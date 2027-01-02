import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('agent', Path(__file__).parents[1] / 'player' / 'agent.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PlayerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.config = {'server': 'http://localhost:3100', 'name': 'Test screen'}
        self.agent = module.Agent(self.config, self.tmp.name)
        self.agent.credentials = {'token': 'test-token', 'server': self.config['server']}

    def response(self, revision='one', assets=None, command=None):
        return {'approved': True, 'blank': False, 'rotation': 0, 'manifest': {'schemaVersion': 1, 'revision': revision, 'items': [], 'assets': assets or []}, 'command': command}

    def asset(self, data, filename='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.mp4'):
        return {'id': 'clip', 'kind': 'video', 'filename': filename, 'url': '/media/' + filename,
                'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}

    def test_site_enrollment_preserves_leading_zeros_and_reuses_credentials(self):
        self.agent = module.Agent({**self.config, 'siteNumber': '001'}, self.tmp.name)
        self.agent.credentials = {}
        with patch.object(self.agent, 'request', side_effect=[{'token': 'paired', 'code': 'ABC123'}, {'approved': False}]) as request:
            self.agent.sync()
            self.assertEqual(request.call_args_list[0].args[1]['siteNumber'], '001')
        with patch.object(self.agent, 'request', return_value={'approved': False}) as request:
            self.agent.sync()
            self.assertEqual(request.call_count, 1)
            self.assertEqual(request.call_args.args[0], '/api/player/sync')

    def test_site_change_clears_metrics_before_failed_media_and_offline_restart(self):
        current = self.response('old')
        current.update(siteId='site-a', dataFeeds={'old-feed': {'data': {'completed': 99}}})
        with patch.object(self.agent, 'request', return_value=current):
            self.agent.sync()
        incoming = self.response('new', [self.asset(b'new media')])
        incoming['siteId'] = 'site-b'
        with patch.object(self.agent, 'request', return_value=incoming), patch.object(self.agent, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                self.agent.sync()
        self.assertEqual(self.agent.state['siteId'], 'site-b')
        self.assertEqual(self.agent.state['dataFeeds'], {})
        self.assertEqual(self.agent.state['manifest']['items'], [])
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['dataFeeds'], {})
        self.assertEqual(restarted.state['manifest']['revision'], 'site-pending')
        with patch.object(restarted, 'request', return_value=self.response('ready') | {'siteId': 'site-b'}):
            restarted.sync()
        self.assertEqual(restarted.state['manifest']['revision'], 'ready')

    def test_transfer_revision_fences_delayed_responses_and_acks_persisted_clear(self):
        module.atomic_json(self.agent.cache / 'identity.json', self.agent.credentials)
        current = self.response('original') | {'siteId': 'site-a', 'siteRevision': 1, 'dataFeeds': {'old-feed': {'data': {'completed': 99}}}}
        with patch.object(self.agent, 'request', return_value=current):
            self.agent.sync()
        incoming = self.response('destination', [self.asset(b'new content')]) | {'siteId': 'site-b', 'siteRevision': 2}
        with patch.object(self.agent, 'request', return_value=incoming), patch.object(self.agent, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                self.agent.sync()
        self.assertEqual(self.agent.state['siteRevision'], 2)
        restarted = module.Agent(self.config, self.tmp.name)
        saved = (restarted.cache / 'state.json').read_bytes()
        for delayed in [current, self.response('legacy'), self.response('wrong-site') | {'siteId': 'site-a', 'siteRevision': 2}, self.response('invalid') | {'siteRevision': True}]:
            with patch.object(restarted, 'request', return_value=delayed) as request:
                with self.assertRaises(ValueError):
                    restarted.sync()
                self.assertEqual(request.call_args.args[1]['siteAck'], 2)
            self.assertEqual((restarted.cache / 'state.json').read_bytes(), saved)
            self.assertEqual(restarted.state['dataFeeds'], {})
        with patch.object(restarted, 'request', return_value=self.response('ready') | {'siteId': 'site-b', 'siteRevision': 2}):
            restarted.sync()
        self.assertEqual(restarted.state['manifest']['revision'], 'ready')

    def test_revoked_metrics_clear_even_when_replacement_media_fails(self):
        current = self.response('current') | {'dataFeeds': {'feed': {'status': 'ready', 'data': {'completed': 42}}}}
        with patch.object(self.agent, 'request', return_value=current):
            self.agent.sync()
        for snapshots in [{'feed': {'status': 'unavailable', 'data': None}}, {}]:
            incoming = self.response('next', [self.asset(b'new media')]) | {'dataFeeds': snapshots}
            with patch.object(self.agent, 'request', return_value=incoming), patch.object(self.agent, 'download', side_effect=OSError('offline')):
                with self.assertRaises(OSError):
                    self.agent.sync()
            self.assertEqual(self.agent.state['manifest']['revision'], 'current')
            self.assertIsNone(self.agent.state['dataFeeds']['feed']['data'])
            self.assertEqual(module.Agent(self.config, self.tmp.name).state['dataFeeds']['feed']['status'], 'unavailable')

    def test_api_json_reads_are_bounded_and_oversized_sync_preserves_cache(self):
        media = b'offline cached media'
        asset = self.asset(media)
        target = self.agent.cache / 'media' / asset['filename']
        target.write_bytes(media)
        current = self.response('current', [asset])
        with patch.object(self.agent, 'request', return_value=current):
            self.agent.sync()
        saved = (self.agent.cache / 'state.json').read_bytes()

        class Bounded(io.BytesIO):
            def read(inner, size=-1):
                self.assertEqual(size, module.JSON_LIMIT + 1)
                return super().read(size)

        exact = json.dumps(self.response('next')).encode()
        exact += b' ' * (module.JSON_LIMIT - len(exact))
        with patch.object(self.agent.opener, 'open', return_value=Bounded(exact)):
            self.assertEqual(self.agent.request('/api/player/sync')['manifest']['revision'], 'next')
        with patch.object(self.agent.opener, 'open', return_value=Bounded(exact + b' ')):
            with self.assertRaisesRegex(ValueError, 'exceeds size limit'):
                self.agent.sync()
        self.assertEqual(self.agent.state['manifest']['revision'], 'current')
        self.assertEqual((self.agent.cache / 'state.json').read_bytes(), saved)
        self.assertEqual(target.read_bytes(), media)
        with patch.object(self.agent.opener, 'open', return_value=Bounded(b'{"token":"test","code":"ABC123"}')):
            self.assertEqual(self.agent.request('/api/player/enroll', {'name': 'Test'})['code'], 'ABC123')

    def test_schema_five_video_and_poster_survive_offline_restart_without_download(self):
        clip, poster = b'optimized silent mp4', b'poster image'
        video = self.asset(clip)
        sidecar = self.asset(poster, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.webp')
        sidecar.update(id='clip-poster', kind='image')
        video['poster'] = {key: sidecar[key] for key in ('filename', 'url', 'bytes', 'sha256')}
        response = self.response('video', [video, sidecar])
        response['manifest']['schemaVersion'] = 5
        with patch.object(self.agent, 'request', return_value=response), patch.object(self.agent.opener, 'open', side_effect=[io.BytesIO(clip), io.BytesIO(poster)]) as opened:
            self.agent.sync()
            self.agent.sync()
        self.assertEqual(opened.call_count, 2)
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['manifest']['assets'][0]['poster']['url'], sidecar['url'])
        with patch.object(restarted.opener, 'open', side_effect=AssertionError('Offline playback cannot fetch content')):
            restarted.download(video)
            restarted.download(sidecar)

    def uhd_image(self, standard, large):
        image = self.asset(standard, 'cccccccc-cccc-cccc-cccc-cccccccccccc.webp')
        image.update(id='photo', kind='image', width=1920, height=1080)
        offer = self.asset(large, 'dddddddd-dddd-dddd-dddd-dddddddddddd.webp')
        image['uhd'] = {key: offer[key] for key in ('filename', 'url', 'bytes', 'sha256')}
        image['uhd'].update(width=3840, height=2160)
        return image

    def test_uhd_display_reads_the_preferred_mode_of_connected_hdmi_outputs(self):
        root = Path(self.tmp.name) / 'drm'
        for name, status, modes in (('card1-HDMI-A-1', 'disconnected', '3840x2160\n'), ('card1-HDMI-A-2', 'connected', '1920x1080\n3840x2160\n')):
            (root / name).mkdir(parents=True)
            (root / name / 'status').write_text(status + '\n')
            (root / name / 'modes').write_text(modes)
        self.assertFalse(module.uhd_display(root))
        (root / 'card1-HDMI-A-2' / 'modes').write_text('3840x2160\n1920x1080\n')
        self.assertTrue(module.uhd_display(root))
        self.assertFalse(module.uhd_display(Path(self.tmp.name) / 'missing'))

    def test_4k_screens_download_4k_image_copies_and_others_keep_the_standard_copy(self):
        standard, large = b'standard image', b'a much larger 4K image'
        image = self.uhd_image(standard, large)
        video = self.asset(b'clip')
        video['uhd'] = dict(image['uhd'], filename='eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee.mp4', url='/media/eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee.mp4')
        response = self.response('uhd', [image, video])
        with patch.object(module, 'uhd_display', return_value=True), patch.object(self.agent, 'request', return_value=json.loads(json.dumps(response))), \
                patch.object(self.agent.opener, 'open', side_effect=[io.BytesIO(large), io.BytesIO(b'clip')]):
            self.agent.sync()
        chosen = self.agent.state['manifest']['assets']
        self.assertEqual(chosen[0]['filename'], image['uhd']['filename'])
        self.assertEqual((chosen[0]['width'], chosen[0]['height']), (3840, 2160))
        # Only images swap, even if a video carries an offer.
        self.assertEqual(chosen[1]['filename'], video['filename'])
        self.assertNotIn('uhd', chosen[0])
        other = module.Agent({**self.config, 'uhdMedia': False}, tempfile.mkdtemp(dir=self.tmp.name))
        other.credentials = self.agent.credentials
        with patch.object(module, 'uhd_display', return_value=True), patch.object(other, 'request', return_value=json.loads(json.dumps(response))), \
                patch.object(other.opener, 'open', side_effect=[io.BytesIO(standard), io.BytesIO(b'clip')]):
            other.sync()
        self.assertEqual(other.state['manifest']['assets'][0]['filename'], image['filename'])
        with self.assertRaises(ValueError):
            module.Agent({**self.config, 'uhdMedia': 'yes'}, self.tmp.name)

    def test_4k_copies_fall_back_to_standard_copies_when_the_cache_is_full(self):
        standard, large = b'standard image', b'a much larger 4K image'
        image = self.uhd_image(standard, large)
        response = self.response('uhd-full', [image])
        with patch.object(module, 'CACHE_LIMIT', len(large) - 1), patch.object(module, 'uhd_display', return_value=True), \
                patch.object(self.agent, 'request', return_value=response), patch.object(self.agent.opener, 'open', side_effect=[io.BytesIO(standard)]):
            self.agent.sync()
        self.assertEqual(self.agent.state['manifest']['assets'][0]['filename'], image['filename'])

    def test_download_reads_bounded_chunks_and_cleans_interruption_and_bad_checksums(self):
        data = b'x' * 200000
        class Chunks(io.BytesIO):
            def read(inner, size=-1):
                self.assertEqual(size, 65536)
                return super().read(size)
        asset = self.asset(data)
        with patch.object(self.agent.opener, 'open', return_value=Chunks(data)):
            self.agent.download(asset)
        target = self.agent.cache / 'media' / asset['filename']
        self.assertEqual(target.read_bytes(), data)
        broken = self.asset(b'new bytes')
        with patch.object(self.agent.opener, 'open', return_value=io.BytesIO(b'wrong data')):
            with self.assertRaises(ValueError):
                self.agent.download(broken)
        self.assertEqual(target.read_bytes(), data)
        self.assertFalse(list(target.parent.glob('*.part')))
        class Interrupted(io.BytesIO):
            def read(inner, size=-1):
                if inner.tell():
                    raise OSError('Transfer interrupted')
                return super().read(3)
        with patch.object(self.agent.opener, 'open', return_value=Interrupted(b'new bytes')):
            with self.assertRaises(OSError):
                self.agent.download(broken)
        self.assertEqual(target.read_bytes(), data)
        self.assertFalse(list(target.parent.glob('*.part')))

    def test_cache_preflight_protects_current_and_prunes_obsolete_and_partial_files(self):
        old = self.asset(b'old-current')
        target = self.agent.cache / 'media' / old['filename']
        target.write_bytes(b'old-current')
        self.agent.state = self.response('old', [old])
        incoming = self.asset(b'new-incoming', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.mp4')
        obsolete = target.parent / 'obsolete.part'
        obsolete.write_bytes(b'leftover')
        with patch.object(module, 'CACHE_LIMIT', 20):
            with self.assertRaisesRegex(ValueError, 'keeping the current'):
                self.agent.prepare_cache([incoming])
        self.assertEqual(target.read_bytes(), b'old-current')
        self.assertFalse(obsolete.exists())
        with patch.object(module.shutil, 'disk_usage', return_value=type('Disk', (), {'free': 0})()):
            with self.assertRaises(ValueError):
                self.agent.prepare_cache([incoming])
        self.assertTrue(target.exists())
        self.agent.state = self.response('incoming', [incoming])
        self.agent.prepare_cache([incoming])
        self.assertFalse(target.exists())

    def test_local_mp4_ranges_are_bounded_and_support_suffix_and_unsatisfiable_requests(self):
        asset = self.asset(b'0123456789')
        (self.agent.cache / 'media' / asset['filename']).write_bytes(b'0123456789')
        server = module.http.server.ThreadingHTTPServer(('127.0.0.1', 0), self.agent.handler())
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            url = 'http://127.0.0.1:' + str(server.server_port) + asset['url']
            for header, expected, content_range in [(None, b'0123456789', None), ('bytes=2-4', b'234', 'bytes 2-4/10'), ('bytes=7-', b'789', 'bytes 7-9/10'), ('bytes=-3', b'789', 'bytes 7-9/10'), ('bytes=8-99', b'89', 'bytes 8-9/10')]:
                request = module.urllib.request.Request(url, headers={'Range': header} if header else {})
                with module.urllib.request.urlopen(request) as response:
                    self.assertEqual(response.status, 206 if header else 200)
                    self.assertEqual(response.headers['Content-Type'], 'video/mp4')
                    self.assertEqual(response.headers['Accept-Ranges'], 'bytes')
                    self.assertEqual(response.headers.get('Content-Range'), content_range)
                    self.assertEqual(response.read(), expected)
            for header in ('bytes=10-', 'bytes=4-2', 'bytes=-0', 'bytes=1-2,4-5', 'bytes=-', 'bad'):
                with self.assertRaises(module.urllib.error.HTTPError) as error:
                    module.urllib.request.urlopen(module.urllib.request.Request(url, headers={'Range': header}))
                self.assertEqual(error.exception.code, 416)
                self.assertEqual(error.exception.headers['Content-Range'], 'bytes */10')
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)

    def test_complete_manifest_survives_offline_restart(self):
        with patch.object(self.agent, 'request', return_value=self.response()):
            self.agent.sync()
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['manifest']['revision'], 'one')
        with patch.object(restarted, 'request', side_effect=OSError('Offline')):
            with self.assertRaises(OSError):
                restarted.sync()
        self.assertEqual(restarted.state['manifest']['revision'], 'one')

    def test_schema_two_published_manifest_with_removed_media_is_accepted(self):
        response = self.response('removed-media')
        response['manifest']['schemaVersion'] = 2
        response['manifest']['items'] = [{
            'slide': {'layers': [{'type': 'image', 'removedMedia': True}]}
        }]
        with patch.object(self.agent, 'request', return_value=response):
            self.agent.sync()
        self.assertEqual(self.agent.state['manifest']['schemaVersion'], 2)
        self.assertEqual(self.agent.state['manifest']['items'][0]['slide']['layers'][0]['removedMedia'], True)

    def test_schema_three_retains_shapes_and_stock_quotes_and_rejects_unknown_schema(self):
        response = self.response('widgets')
        response['manifest']['schemaVersion'] = 3
        response['manifest']['stocks'] = {'WMT': {'price': 105, 'status': 'ready'}}
        response['manifest']['items'] = [{'slide': {'layers': [{'type': 'shape', 'shape': {'kind': 'circle'}}, {'type': 'stocks', 'stocks': {'symbols': ['WMT']}}]}}]
        with patch.object(self.agent, 'request', return_value=response):
            self.agent.sync()
        self.assertEqual(self.agent.state['manifest']['stocks']['WMT']['price'], 105)
        response['manifest']['schemaVersion'] = 6
        with patch.object(self.agent, 'request', return_value=response):
            with self.assertRaises(ValueError):
                self.agent.sync()
        self.assertEqual(json.loads((self.agent.cache / 'state.json').read_text())['manifest']['schemaVersion'], 3)

    def test_data_feeds_survive_offline_restart_and_clear_when_revoked(self):
        response = self.response('data')
        response['manifest']['schemaVersion'] = 4
        response['dataFeeds'] = {'feed': {'status': 'ready', 'data': {'value': 75}, 'updatedAt': '2026-10-06T10:00:00Z'}}
        with patch.object(self.agent, 'request', return_value=response):
            self.agent.sync()
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['dataFeeds']['feed']['data']['value'], 75)
        with patch.object(restarted, 'request', side_effect=OSError('Offline')):
            with self.assertRaises(OSError):
                restarted.sync()
        self.assertEqual(restarted.state['dataFeeds']['feed']['data']['value'], 75)
        response['dataFeeds'] = {'feed': {'status': 'unavailable', 'data': None}}
        with patch.object(restarted, 'request', return_value=response):
            restarted.sync()
        self.assertIsNone(restarted.state['dataFeeds']['feed']['data'])
        self.assertIsNone(module.Agent(self.config, self.tmp.name).state['dataFeeds']['feed']['data'])

    def test_weather_persists_offline_and_retains_last_snapshot_for_assigned_locations(self):
        weather = {'41.8781,-87.6298': {'status': 'ready', 'fetchedAt': '2026-09-16T12:00:00Z', 'periods': [{'temperatureF': 72}]}}
        with patch.object(self.agent, 'request', return_value={**self.response(), 'weather': weather}):
            self.agent.sync()
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['weather'], weather)
        with patch.object(self.agent, 'request', return_value={**self.response(), 'weather': {'41.8781,-87.6298': {'status': 'loading', 'periods': []}}}):
            self.agent.sync()
        self.assertEqual(self.agent.state['weather']['41.8781,-87.6298']['periods'], weather['41.8781,-87.6298']['periods'])
        self.assertEqual(self.agent.state['weather']['41.8781,-87.6298']['status'], 'stale')
        with patch.object(self.agent, 'request', return_value={**self.response(), 'weather': {}}):
            self.agent.sync()
        self.assertEqual(self.agent.state['weather'], {})
        with patch.object(restarted, 'request', side_effect=OSError('Offline')):
            with self.assertRaises(OSError):
                restarted.sync()
        self.assertEqual(restarted.state['weather'], weather)

    def test_weather_forecast_and_observation_fallback_are_independent(self):
        location = '41.8781,-87.6298'
        previous = {'status': 'ready', 'fetchedAt': '2026-09-16T12:00:00Z', 'periods': [{'temperatureF': 72}], 'observation': {'temperatureF': 68}}
        self.agent.state = {**self.response(), 'weather': {location: previous}}
        latest = {'status': 'stale', 'periods': [], 'observation': {'temperatureF': 70}, 'observationStatus': 'ready'}
        with patch.object(self.agent, 'request', return_value={**self.response(), 'weather': {location: latest}}):
            self.agent.sync()
        merged = self.agent.state['weather'][location]
        self.assertEqual(merged['periods'], previous['periods'])
        self.assertEqual(merged['observation']['temperatureF'], 70)
        self.assertEqual(merged['observationStatus'], 'ready')
        latest = {'status': 'ready', 'periods': [{'temperatureF': 75}], 'fetchedAt': '2026-09-16T13:00:00Z'}
        with patch.object(self.agent, 'request', return_value={**self.response(), 'weather': {location: latest}}):
            self.agent.sync()
        merged = self.agent.state['weather'][location]
        self.assertEqual(merged['periods'], latest['periods'])
        self.assertEqual(merged['observation']['temperatureF'], 70)
        self.assertEqual(merged['observationStatus'], 'unavailable')

    def test_disconnect_retains_cache_and_retries_at_fifteen_second_cadence(self):
        with patch.object(self.agent, 'request', return_value=self.response()):
            self.agent.sync()
        self.assertTrue(self.agent.connected)
        with patch.object(self.agent, 'sync', side_effect=OSError('Offline')), patch.object(module.time, 'monotonic', side_effect=[100, 110]), patch.object(module.time, 'sleep', side_effect=StopIteration) as sleep:
            with self.assertRaises(StopIteration):
                self.agent.loop()
        sleep.assert_called_once_with(5)
        self.assertFalse(self.agent.connected)
        self.assertEqual(self.agent.state['manifest']['revision'], 'one')
        with patch.object(self.agent, 'request', return_value=self.response()):
            self.agent.sync()
        self.assertTrue(self.agent.connected)
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertFalse(restarted.connected)

    def test_recovery_credentials_are_cached_separately_from_playback_state(self):
        player_id = '12345678-1234-1234-1234-123456789abc'
        self.agent.credentials['id'] = player_id
        self.agent.state = self.response()
        value = dict(playerId=player_id, ssid=player_id.replace('-', ''), password='a' * 24, hidden=True)
        with patch.object(self.agent, 'request', return_value=value) as request:
            self.agent.ensure_recovery()
            self.agent.recovery_next = 0
            self.agent.ensure_recovery()
        self.assertEqual(request.call_count, 1)
        self.assertNotIn(value['password'], json.dumps(self.agent.state))
        self.assertEqual(json.loads((self.agent.cache / 'recovery.json').read_text())['password'], value['password'])
    def test_failed_download_does_not_replace_last_good_manifest(self):
        with patch.object(self.agent, 'request', return_value=self.response()):
            self.agent.sync()
        with patch.object(self.agent, 'request', return_value=self.response('two', [self.asset(b'image')])), patch.object(self.agent, 'download', side_effect=OSError('Incomplete')):
            with self.assertRaises(OSError):
                self.agent.sync()
        state = json.loads((Path(self.tmp.name) / 'state.json').read_text())
        self.assertEqual(state['manifest']['revision'], 'one')

    def test_refresh_command_is_durable_and_not_repeated(self):
        command = {'id': 'command-one', 'type': 'refresh'}
        with patch.object(self.agent, 'request', side_effect=lambda *args: self.response(command=command.copy())):
            self.agent.sync()
            self.agent.sync()
        self.assertEqual(self.agent.state['generation'], 1)
        restarted = module.Agent(self.config, self.tmp.name)
        self.assertEqual(restarted.state['commandAck'], 'command-one')

    def test_asset_url_cannot_escape_server_media_path(self):
        with self.assertRaises(ValueError):
            self.agent.download({'filename': '../../identity.json', 'url': 'http://other.example'})

    def test_valid_cached_image_skips_network(self):
        name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp'
        data = b'cached image bytes'
        (Path(self.tmp.name) / 'media' / name).write_bytes(data)
        asset = {'filename': name, 'url': '/media/' + name, 'sha256': hashlib.sha256(data).hexdigest()}
        with patch.object(self.agent.opener, 'open', side_effect=AssertionError('Unexpected download')):
            self.agent.download(asset)

    def test_cloudflare_access_headers_accompany_sync_and_media_without_replacing_device_token(self):
        config = {'server': 'https://openframe.example.com', 'cloudflare_access': {'client_id': 'test-client.access', 'client_secret': 'test-secret'}}
        agent = module.Agent(config, Path(self.tmp.name) / 'cloudflare')
        agent.credentials = {'token': 'device-token', 'server': config['server']}
        data = b'image data'
        asset = {'filename': 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp', 'url': '/media/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp', 'sha256': hashlib.sha256(data).hexdigest()}
        with patch.object(agent.opener, 'open', side_effect=[io.BytesIO(b'{"approved":true}'), io.BytesIO(data)]) as open_request:
            agent.request('/api/player/sync', {})
            agent.download(asset)
        for call in open_request.call_args_list:
            request = call.args[0]
            headers = {k.lower(): v for k, v in request.header_items()}
            self.assertEqual(headers['cf-access-client-id'], 'test-client.access')
            self.assertEqual(headers['cf-access-client-secret'], 'test-secret')
            self.assertEqual(headers['authorization'], 'Bearer device-token')
            self.assertTrue(request.full_url.startswith('https://openframe.example.com/'))

    def test_cloudflare_credentials_require_https_complete_fields_and_safe_header_values(self):
        for config in (
            {'server': 'http://openframe.example.com', 'cloudflare_access': {'client_id': 'id', 'client_secret': 'secret'}},
            {'server': 'https://openframe.example.com', 'cloudflare_access': {'client_id': 'id'}},
            {'server': 'https://openframe.example.com', 'cloudflare_access': {'client_id': 'id', 'client_secret': 'secret\r\nInjected: header'}},
            {'server': 'https://openframe.example.com', 'cloudflare_access': {'client_id': 'id', 'client_secret': ''}},
        ):
            with self.subTest(config=config):
                with self.assertRaises(ValueError):
                    module.connection_settings(config)
        self.assertEqual(module.connection_settings({'server': 'http://192.168.1.10:3100/'})[0], 'http://192.168.1.10:3100')
        for address in ('https://user:password@example.com', 'https://example.com/subpath', 'https://example.com:0', 'https://example.com?token=secret', ' https://example.com'):
            with self.assertRaises(ValueError):
                module.normalize_server(address)

    def test_connection_check_uses_access_auth_but_does_not_enroll_or_expose_secrets(self):
        config = {'server': 'https://openframe.example.com', 'cloudflare_access': {'client_id': 'test-client', 'client_secret': 'test-secret'}}
        with patch.object(module.urllib.request, 'build_opener') as builder:
            builder.return_value.open.return_value = io.BytesIO(b'{"ok":true,"version":"0.1.0"}')
            result = module.check_connection(config)
            request = builder.return_value.open.call_args.args[0]
        self.assertEqual(request.full_url, 'https://openframe.example.com/api/health')
        headers = {k.lower(): v for k, v in request.header_items()}
        self.assertEqual(headers['cf-access-client-secret'], 'test-secret')
        self.assertNotIn('authorization', headers)
        self.assertTrue(result['reachable'])
        self.assertNotIn('test-secret', json.dumps(result))
        self.assertFalse((Path(self.tmp.name) / 'identity.json').exists())
        with patch.object(module.urllib.request, 'build_opener') as builder:
            builder.return_value.open.return_value = io.BytesIO(b'{"ok":false}')
            with self.assertRaisesRegex(ValueError, 'OpenFrame health'):
                module.check_connection(config)

    def test_cross_origin_and_https_downgrade_redirects_cannot_forward_secrets(self):
        handler = module.SameOriginRedirects()
        request = module.urllib.request.Request('https://openframe.example.com/api/player/sync', headers={'Authorization': 'Bearer private-token', 'CF-Access-Client-Secret': 'private-access-secret'})
        for url in ('https://other.example/api/player/sync', 'http://openframe.example.com/api/player/sync', 'https://openframe.example.com:8443/api/player/sync', 'https://user:pass@openframe.example.com/api/player/sync'):
            with self.assertRaises(ValueError):
                handler.redirect_request(request, None, 302, 'Moved', {}, url)
        redirected = handler.redirect_request(request, None, 302, 'Moved', {}, 'https://openframe.example.com:443/new-path')
        self.assertEqual(redirected.full_url, 'https://openframe.example.com:443/new-path')

    def test_proxy_401_keeps_cache_and_identity_but_openframe_revocation_clears_them(self):
        for body, revoked in ((b'<html>Cloudflare Access denied</html>', False), (b'{"error":"Access denied"}', False), (b'{"code":"DEVICE_CREDENTIALS_INVALID"}', True), (b'{"error":"Device credentials invalid"}', True)):
            self.agent.credentials = {'token': 'test-token', 'server': self.config['server']}
            with patch.object(self.agent, 'request', return_value=self.response()):
                self.agent.sync()
            error = module.urllib.error.HTTPError(self.config['server'] + '/api/player/sync', 401, 'Unauthorized', {}, io.BytesIO(body))
            with patch.object(self.agent, 'sync', side_effect=error), patch.object(module.time, 'sleep', side_effect=StopIteration):
                with self.assertRaises(StopIteration):
                    self.agent.loop()
            self.assertEqual(not bool(self.agent.credentials), revoked)
            self.assertEqual(self.agent.state['approved'], not revoked)

    def test_changing_server_does_not_reuse_cached_approval(self):
        with patch.object(self.agent, 'request', return_value=self.response()):
            self.agent.sync()
        switched = module.Agent({'server': 'http://other-server:3100'}, self.tmp.name)
        self.assertFalse(switched.state['approved'])
        self.assertEqual(switched.credentials, {})

    def test_reboot_requires_explicit_local_capability(self):
        with patch.object(self.agent, 'request', return_value=self.response(command={'id': 'reboot-one', 'type': 'reboot'})), patch.object(module.subprocess, 'run') as run:
            self.agent.sync()
        run.assert_not_called()
        self.assertIn('Reboot disabled', self.agent.error)

    def test_unchanged_publication_does_not_reread_images_on_each_heartbeat(self):
        asset = self.asset(b'cached')
        def save(asset):
            (self.agent.cache / 'media' / asset['filename']).write_bytes(b'cached')
        with patch.object(self.agent, 'request', side_effect=lambda *args: self.response(assets=[asset.copy()])), patch.object(self.agent, 'download', side_effect=save) as download:
            self.agent.sync()
            self.agent.sync()
        self.assertEqual(download.call_count, 1)

    def test_player_serves_shared_text_layout_but_not_private_files(self):
        server = module.http.server.ThreadingHTTPServer(('127.0.0.1', 0), self.agent.handler())
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = 'http://127.0.0.1:' + str(server.server_port)
            for filename in ('text-layout.js', 'counter.js', 'image-layout.js', 'shape.js', 'stocks.js', 'data-feeds.js', 'data-cards.js', 'playback.js', 'frame.js', 'widgets.js'):
                with module.urllib.request.urlopen(base + '/' + filename) as response:
                    self.assertEqual(response.headers.get('Content-Type'), 'text/javascript')
                    self.assertTrue(response.read())
            with self.assertRaises(module.urllib.error.HTTPError) as error:
                module.urllib.request.urlopen(base + '/identity.json')
            self.assertEqual(error.exception.code, 404)
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_playback_status_is_validated_locally_and_forwarded_on_sync(self):
        server = module.http.server.ThreadingHTTPServer(('127.0.0.1', 0), self.agent.handler())
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = 'http://127.0.0.1:' + str(server.server_port)
            status = {'phase': 'waiting', 'preparationMs': 250, 'missedDeadlines': 2, 'slideId': 'slide', 'error': 'Late content'}
            def post(value, headers=None):
                request = module.urllib.request.Request(base + '/local/playback', data=json.dumps(value).encode(), headers={'Content-Type': 'application/json', **(headers or {})})
                return module.urllib.request.urlopen(request)
            with post(status, {'Origin': base}) as response:
                self.assertEqual(response.status, 204)
            with patch.object(self.agent, 'request', return_value=self.response()) as request:
                self.agent.sync()
                self.assertEqual(request.call_args.args[1]['playback'], status)
            for invalid in ({'phase': 'fake'}, {'phase': 'playing', 'missedDeadlines': -1}, [], {'phase': 'playing', 'preparationMs': float('nan')}):
                with self.assertRaises(module.urllib.error.HTTPError) as error:
                    post(invalid)
                self.assertEqual(error.exception.code, 400)
            for headers in ({'Origin': 'http://attacker.example'}, {'Host': 'attacker.example'}):
                with self.assertRaises(module.urllib.error.HTTPError) as error:
                    post(status, headers)
                self.assertEqual(error.exception.code, 403)
            self.assertEqual(self.agent.playback, status)
            self.agent.playback_at = module.time.monotonic() - 31
            with patch.object(self.agent, 'request', return_value=self.response()) as request:
                self.agent.sync()
                self.assertEqual(request.call_args.args[1]['playback']['phase'], 'stalled')
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_local_images_are_streamed_with_immutable_cache_headers(self):
        filename = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp'
        data = b'image-content' * 20000
        (Path(self.tmp.name) / 'media' / filename).write_bytes(data)
        server = module.http.server.ThreadingHTTPServer(('127.0.0.1', 0), self.agent.handler())
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = 'http://127.0.0.1:' + str(server.server_port)
            with module.urllib.request.urlopen(base + '/media/' + filename) as response:
                self.assertEqual(int(response.headers.get('Content-Length')), len(data))
                self.assertIn('immutable', response.headers.get('Cache-Control'))
                self.assertEqual(response.read(), data)
            with module.urllib.request.urlopen(base + '/local/state') as response:
                self.assertEqual(response.headers.get('Cache-Control'), 'no-store')
            for script in ('weather.js', 'weather-icons.js', 'clock.js'):
                with module.urllib.request.urlopen(base + '/' + script) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(b'export', response.read())
            request = module.urllib.request.Request(base + '/local/state', headers={'Host': 'attacker.example'})
            with self.assertRaises(module.urllib.error.HTTPError) as error:
                module.urllib.request.urlopen(request)
            self.assertEqual(error.exception.code, 403)
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == '__main__':
    unittest.main()
