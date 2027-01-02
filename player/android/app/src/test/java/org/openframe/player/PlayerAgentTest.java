package org.openframe.player;

import com.sun.net.httpserver.HttpServer;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import org.junit.Rule;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.Assert.*;

public class PlayerAgentTest {
    @Rule public TemporaryFolder temp = new TemporaryFolder();
    private HttpServer server;
    private String origin;
    private JSONObject response, lastRequest, lastEnrollment;
    private String unauthorizedCode;
    private int status = 200;
    private int enrollmentStatus = 201;
    private String enrollmentBody, syncBody;
    private String responseType = "application/json";
    private final AtomicInteger enrollments = new AtomicInteger();
    private final byte[] image = "test image bytes".getBytes(StandardCharsets.UTF_8);
    private final AtomicInteger mediaRequests = new AtomicInteger();
    private static final String VIDEO = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.mp4";
    private static final String FILE = "12345678-1234-1234-1234-123456789012.webp";
    private static final String UHD = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.webp";

    @Before public void start() throws Exception {
        response = new JSONObject().put("approved", false).put("code", "ABC123");
        server = HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            try {
                String path = exchange.getRequestURI().getPath();
                byte[] body;
                int code = 200;
                if (path.equals("/api/player/enroll")) {
                    enrollments.incrementAndGet();
                    lastEnrollment = new JSONObject(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                    code = enrollmentStatus;
                    body = (enrollmentBody == null ? "{\"id\":\"device\",\"token\":\"secret-token\",\"code\":\"ABC123\"}" : enrollmentBody).getBytes(StandardCharsets.UTF_8);
                } else if (!"Bearer secret-token".equals(exchange.getRequestHeaders().getFirst("Authorization"))) {
                    code = 403; body = new byte[0];
                } else if (path.equals("/api/player/sync")) {
                    lastRequest = new JSONObject(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                    code = status;
                    body = (syncBody != null ? syncBody : code == 200 ? response.toString() : new JSONObject().put("code", unauthorizedCode).toString()).getBytes(StandardCharsets.UTF_8);
                } else if (path.equals("/media/" + FILE) || path.equals("/media/" + VIDEO) || path.equals("/media/" + UHD)) {
                    mediaRequests.incrementAndGet();
                    body = image;
                } else { code = 404; body = new byte[0]; }
                exchange.getResponseHeaders().set("Content-Type", responseType);
                exchange.sendResponseHeaders(code, body.length);
                exchange.getResponseBody().write(body);
            } catch (Exception ex) { throw new java.io.IOException(ex); }
            finally { exchange.close(); }
        });
        server.start();
        origin = "http://127.0.0.1:" + server.getAddress().getPort();
    }
    @After public void stop() { if (server != null) server.stop(0); }

    private PlayerAgent agent() throws Exception { return new PlayerAgent(temp.getRoot(), origin, "Test TV", "0.10.1"); }

    private void publish(String revision, String checksum) throws Exception {
        JSONObject asset = new JSONObject().put("filename", FILE).put("url", "/media/" + FILE).put("sha256", checksum);
        response = new JSONObject().put("approved", true).put("rotation", 90).put("blank", false)
                .put("manifest", new JSONObject().put("schemaVersion", 1).put("revision", revision)
                        .put("items", new JSONArray()).put("assets", new JSONArray().put(asset)));
    }

    @Test public void pairsPersistsAndHidesCredentials() throws Exception {
        PlayerAgent first = agent(); first.tick();
        assertEquals("ABC123", new JSONObject(first.snapshot()).getString("code"));
        assertFalse(first.snapshot().contains("secret-token"));
        assertFalse(first.snapshot().contains(origin));
        agent().tick();
        assertEquals(1, enrollments.get());
    }

    @Test public void kioskStoreNumberUsesConfirmedAssignmentAndSurvivesReopen() throws Exception {
        PlayerAgent player = new PlayerAgent(temp.getRoot(), origin, "TV", "0.15.8", "999");
        player.tick();
        assertEquals("", player.assignedStoreNumber());
        publish("assigned", PlayerAgent.sha256(image));
        response.put("siteId", "site-a").put("siteNumber", "42").put("siteRevision", 1);
        player.tick();
        assertEquals("42", player.assignedStoreNumber());
        assertEquals("42", agent().assignedStoreNumber());
        assertFalse(player.snapshot().contains("siteNumber"));
        response.put("approved", false);
        player.tick();
        assertEquals("", player.assignedStoreNumber());
    }

    @Test public void enrollmentIncludesSiteAndKeepsIdentity() throws Exception {
        PlayerAgent player = new PlayerAgent(temp.getRoot(), origin, "North TV", "0.15.1", "001");
        player.tick();
        assertEquals("001", lastEnrollment.getString("siteNumber"));
        new PlayerAgent(temp.getRoot(), origin, "North TV", "0.15.1", "002").tick();
        assertEquals(1, enrollments.get());
        assertEquals("001", PlayerAgent.normalizeSiteNumber(" 001 "));
        try { PlayerAgent.normalizeSiteNumber("not-a-site"); fail(); } catch (IllegalArgumentException expected) { }
    }

    @Test public void nullSitePreservesLegacyCacheWhenNewMediaFails() throws Exception {
        PlayerAgent player = agent();
        publish("legacy", PlayerAgent.sha256(image));
        player.tick();
        publish("failed", "0".repeat(64));
        response.put("siteId", JSONObject.NULL);
        player.tick();
        assertEquals("legacy", new JSONObject(player.snapshot()).getJSONObject("manifest").getString("revision"));
    }

    @Test public void siteChangeClearsOldMetricsEvenIfNewMediaFails() throws Exception {
        PlayerAgent player = agent();
        publish("old", PlayerAgent.sha256(image));
        response.put("siteId", "site-a").put("dataFeeds", new JSONObject().put("old-feed", new JSONObject().put("data", new JSONObject().put("completed", 99))));
        player.tick();
        assertTrue(player.snapshot().contains("old-feed"));
        publish("new", "0".repeat(64));
        response.put("siteId", "site-b");
        player.tick();
        JSONObject cleared = new JSONObject(player.snapshot());
        assertEquals(0, cleared.getJSONObject("dataFeeds").length());
        assertEquals("site-pending", cleared.getJSONObject("manifest").getString("revision"));
        assertFalse(agent().snapshot().contains("old-feed"));
    }

    @Test public void transferRevisionRejectsDelayedRepliesAndAcknowledgesPersistedClear() throws Exception {
        PlayerAgent player = agent();
        publish("original", PlayerAgent.sha256(image));
        response.put("siteId", "site-a").put("siteRevision", 1)
                .put("dataFeeds", new JSONObject().put("old-feed", new JSONObject().put("data", new JSONObject().put("completed", 99))));
        player.tick();
        publish("destination", "0".repeat(64));
        response.put("siteId", "site-b").put("siteRevision", 2);
        player.tick();
        PlayerAgent restarted = agent();
        publish("delayed", PlayerAgent.sha256(image));
        response.put("siteId", "site-a").put("siteRevision", 1)
                .put("dataFeeds", new JSONObject().put("old-feed", new JSONObject().put("data", new JSONObject().put("completed", 99))));
        restarted.tick();
        assertEquals(2, lastRequest.getLong("siteAck"));
        assertFalse(restarted.snapshot().contains("old-feed"));
        assertEquals("site-pending", new JSONObject(restarted.snapshot()).getJSONObject("manifest").getString("revision"));
        response.put("siteRevision", 2);
        restarted.tick();
        assertFalse(restarted.snapshot().contains("old-feed"));
        response.remove("siteRevision");
        restarted.tick();
        assertFalse(restarted.snapshot().contains("old-feed"));
        response.put("siteId", "site-b").put("siteRevision", 2).remove("dataFeeds");
        restarted.tick();
        assertEquals("delayed", new JSONObject(restarted.snapshot()).getJSONObject("manifest").getString("revision"));
    }

    @Test public void revokedMetricsClearBeforeReplacementMediaCompletes() throws Exception {
        PlayerAgent player = agent();
        publish("current", PlayerAgent.sha256(image));
        response.put("dataFeeds", new JSONObject().put("feed", new JSONObject().put("status", "ready").put("data", new JSONObject().put("completed", 42))));
        player.tick();
        publish("next", "0".repeat(64));
        response.put("dataFeeds", new JSONObject().put("feed", new JSONObject().put("status", "unavailable").put("data", JSONObject.NULL)));
        player.tick();
        JSONObject visible = new JSONObject(player.snapshot());
        assertEquals("current", visible.getJSONObject("manifest").getString("revision"));
        assertTrue(visible.getJSONObject("dataFeeds").getJSONObject("feed").isNull("data"));
        assertTrue(new JSONObject(agent().snapshot()).getJSONObject("dataFeeds").getJSONObject("feed").isNull("data"));
    }

    @Test public void legacyEnrollment200StillPairs() throws Exception {
        enrollmentStatus = 200;
        PlayerAgent player = agent(); player.tick();
        assertEquals("ABC123", new JSONObject(player.snapshot()).getString("code"));
        assertNotNull(lastRequest);
    }

    @Test public void enrollmentCodeRemainsVisibleWhenInitialSyncFails() throws Exception {
        status = 503;
        PlayerAgent player = agent(); player.tick();
        JSONObject failed = new JSONObject(player.snapshot());
        assertEquals("ABC123", failed.getString("code"));
        assertTrue(failed.getString("error").contains("HTTP 503"));
        assertFalse(player.snapshot().contains("secret-token"));
        status = 200;
        PlayerAgent restarted = agent(); restarted.tick();
        assertEquals("ABC123", new JSONObject(restarted.snapshot()).getString("code"));
        assertEquals(1, enrollments.get());
    }

    @Test public void pendingEnrollmentLimitExplainsServerCleanup() throws Exception {
        enrollmentStatus = 429;
        PlayerAgent player = agent(); player.tick();
        String error = new JSONObject(player.snapshot()).getString("error");
        assertTrue(error.contains("HTTP 429"));
        assertTrue(error.contains("Remove unused pending screens"));
        assertNull(lastRequest);
        assertFalse(new JSONObject(player.snapshot()).has("code"));
    }

    @Test public void acceptsApprovedPlayerWithNoAssignedPlaylist() throws Exception {
        response = new JSONObject().put("approved", true).put("rotation", 0).put("blank", false)
                .put("command", JSONObject.NULL).put("weather", new JSONObject())
                .put("manifest", new JSONObject().put("schemaVersion", 1).put("revision", "empty")
                        .put("name", "No published playlist").put("items", new JSONArray()).put("assets", new JSONArray()));
        PlayerAgent player = agent(); player.tick();
        JSONObject state = new JSONObject(player.snapshot());
        assertTrue(state.getBoolean("approved"));
        assertEquals("empty", state.getJSONObject("manifest").getString("revision"));
        assertTrue(state.getJSONObject("connection").getBoolean("connected"));
        assertTrue(state.isNull("error"));
        player.tick();
        assertEquals("empty", lastRequest.getString("revision"));
        assertEquals(1, enrollments.get());
    }

    @Test public void acceptsSchemaTwoRemovedMediaManifest() throws Exception {
        response = new JSONObject().put("approved", true).put("rotation", 0).put("blank", false)
                .put("command", JSONObject.NULL).put("weather", new JSONObject())
                .put("manifest", new JSONObject().put("schemaVersion", 2).put("revision", "removed-media")
                        .put("name", "Removed media").put("items", new JSONArray().put(
                                new JSONObject().put("slide", new JSONObject().put("layers", new JSONArray().put(
                                        new JSONObject().put("type", "image").put("removedMedia", true))))))
                        .put("assets", new JSONArray()));
        PlayerAgent player = agent(); player.tick();
        JSONObject manifest = new JSONObject(player.snapshot()).getJSONObject("manifest");
        assertEquals(2, manifest.getInt("schemaVersion"));
        assertTrue(manifest.getJSONArray("items").getJSONObject(0)
                .getJSONObject("slide").getJSONArray("layers").getJSONObject(0).getBoolean("removedMedia"));
    }

    @Test public void acceptsSchemaThreeAndRetainsStockSnapshots() throws Exception {
        response = new JSONObject().put("approved", true).put("rotation", 0).put("blank", false)
                .put("manifest", new JSONObject().put("schemaVersion", 3).put("revision", "widgets")
                        .put("name", "Widgets").put("items", new JSONArray()).put("assets", new JSONArray())
                        .put("stocks", new JSONObject().put("WMT", new JSONObject().put("price", 105))));
        PlayerAgent player = agent(); player.tick();
        JSONObject manifest = new JSONObject(player.snapshot()).getJSONObject("manifest");
        assertEquals(3, manifest.getInt("schemaVersion"));
        assertEquals(105, manifest.getJSONObject("stocks").getJSONObject("WMT").getInt("price"));
        response.getJSONObject("manifest").put("schemaVersion", 6);
        player.tick();
        assertEquals(3, new JSONObject(player.snapshot()).getJSONObject("manifest").getInt("schemaVersion"));
    }

    @Test public void dataFeedsPersistOfflineAndClearAfterRevocation() throws Exception {
        response = new JSONObject().put("approved", true).put("rotation", 0).put("blank", false)
                .put("manifest", new JSONObject().put("schemaVersion", 4).put("revision", "data")
                        .put("items", new JSONArray()).put("assets", new JSONArray()))
                .put("dataFeeds", new JSONObject().put("feed", new JSONObject().put("status", "ready")
                        .put("data", new JSONObject().put("value", 75))));
        PlayerAgent player = agent(); player.tick();
        assertEquals(75, new JSONObject(player.snapshot()).getJSONObject("dataFeeds").getJSONObject("feed").getJSONObject("data").getInt("value"));
        status = 503;
        PlayerAgent restarted = agent(); restarted.tick();
        assertEquals(75, new JSONObject(restarted.snapshot()).getJSONObject("dataFeeds").getJSONObject("feed").getJSONObject("data").getInt("value"));
        status = 200;
        response.put("dataFeeds", new JSONObject().put("feed", new JSONObject().put("status", "unavailable").put("data", JSONObject.NULL)));
        restarted.tick();
        assertTrue(new JSONObject(restarted.snapshot()).getJSONObject("dataFeeds").getJSONObject("feed").isNull("data"));
        PlayerAgent cleared = agent(); cleared.tick();
        assertTrue(new JSONObject(cleared.snapshot()).getJSONObject("dataFeeds").getJSONObject("feed").isNull("data"));
        assertFalse(cleared.snapshot().contains("secret-token"));
    }

    @Test public void enrollmentAndSyncRejectUnexpectedSuccessStatuses() throws Exception {
        enrollmentStatus = 202;
        PlayerAgent player = agent(); player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("HTTP 202"));
        assertNull(lastRequest);
        enrollmentStatus = 201;
        player.tick();
        assertEquals("ABC123", new JSONObject(player.snapshot()).getString("code"));
        status = 201; player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("HTTP 201"));
        assertFalse(new JSONObject(player.snapshot()).getJSONObject("connection").getBoolean("connected"));
    }

    @Test public void htmlAndInvalidJsonErrorsDoNotExposeResponseBodies() throws Exception {
        enrollmentBody = "<!doctype html><html>proxy-private-value</html>";
        responseType = "text/html; charset=utf-8";
        PlayerAgent player = agent(); player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("webpage"));
        assertFalse(player.snapshot().contains("proxy-private-value"));
        assertFalse(player.snapshot().contains("<!doctype"));
        enrollmentBody = null; responseType = "application/json";
        player.tick();
        assertEquals("ABC123", new JSONObject(player.snapshot()).getString("code"));
        syncBody = "invalid-json-with-private-value";
        player.tick();
        JSONObject state = new JSONObject(player.snapshot());
        assertEquals("ABC123", state.getString("code"));
        assertTrue(state.getString("error").contains("invalid player API response"));
        assertFalse(player.snapshot().contains("private-value"));
        syncBody = "<!doctype html><html>proxy-private-value</html>";
        player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("webpage"));
        assertFalse(player.snapshot().contains("private-value"));
    }

    @Test public void redirectsAndProxyHtmlDenialsPreserveIdentity() throws Exception {
        PlayerAgent player = agent(); player.tick();
        syncBody = "<!doctype html><html>proxy-private-value</html>";
        responseType = "text/html";
        status = 302; player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("redirected"));
        status = 401; player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("HTTP 401"));
        assertEquals("ABC123", new JSONObject(player.snapshot()).getString("code"));
        assertFalse(player.snapshot().contains("private-value"));
        status = 200; syncBody = null; responseType = "application/json"; player.tick();
        assertTrue(new JSONObject(player.snapshot()).isNull("error"));
        assertEquals(1, enrollments.get());
    }

    @Test public void cachesOnlyCompleteVerifiedPublicationsAndRestartsOffline() throws Exception {
        publish("one", PlayerAgent.sha256(image));
        PlayerAgent player = agent(); player.tick();
        assertEquals("one", new JSONObject(player.snapshot()).getJSONObject("manifest").getString("revision"));
        assertArrayEquals(image, Files.readAllBytes(new java.io.File(player.media, FILE).toPath()));
        publish("two", "0".repeat(64)); player.tick();
        assertEquals("one", new JSONObject(player.snapshot()).getJSONObject("manifest").getString("revision"));
        status = 503;
        PlayerAgent restarted = agent(); restarted.tick();
        JSONObject offline = new JSONObject(restarted.snapshot());
        assertEquals("one", offline.getJSONObject("manifest").getString("revision"));
        assertFalse(offline.getJSONObject("connection").getBoolean("connected"));
    }

    @Test public void fourKScreensDownloadFourKCopiesAndOtherScreensKeepTheStandardCopy() throws Exception {
        publish("uhd", PlayerAgent.sha256(image));
        response.getJSONObject("manifest").getJSONArray("assets").getJSONObject(0).put("kind", "image")
                .put("uhd", new JSONObject().put("filename", UHD).put("url", "/media/" + UHD)
                        .put("sha256", PlayerAgent.sha256(image)).put("bytes", image.length).put("width", 3840).put("height", 2160));
        PlayerAgent player = agent();
        player.setUhd(true, false);
        player.tick();
        JSONObject chosen = new JSONObject(player.snapshot()).getJSONObject("manifest").getJSONArray("assets").getJSONObject(0);
        assertEquals(UHD, chosen.getString("filename"));
        assertEquals(3840, chosen.getInt("width"));
        assertFalse(chosen.has("uhd"));
        assertTrue(new java.io.File(player.media, UHD).isFile());
        player.setUhd(false, true);
        player.tick();
        chosen = new JSONObject(player.snapshot()).getJSONObject("manifest").getJSONArray("assets").getJSONObject(0);
        assertEquals(FILE, chosen.getString("filename"));
    }

    @Test public void fourKVideoNeedsBothAFourKSurfaceAndAFourKDecoder() throws Exception {
        JSONObject offer = new JSONObject().put("filename", VIDEO).put("url", "/media/" + VIDEO).put("sha256", "1".repeat(64)).put("bytes", 60L * 1024 * 1024);
        JSONArray offered = new JSONArray().put(new JSONObject().put("kind", "video").put("filename", "cccccccc-cccc-cccc-cccc-cccccccccccc.mp4")
                .put("url", "/media/cccccccc-cccc-cccc-cccc-cccccccccccc.mp4").put("sha256", "0".repeat(64)).put("uhd", offer));
        assertEquals("cccccccc-cccc-cccc-cccc-cccccccccccc.mp4", PlayerAgent.chooseVariants(offered, true, false).getJSONObject(0).getString("filename"));
        JSONObject video = PlayerAgent.chooseVariants(offered, true, true).getJSONObject(0);
        assertEquals(VIDEO, video.getString("filename"));
        // A 4K video may exceed the standard media limit; an image may not.
        PlayerAgent.validateAsset(video);
        JSONObject image = new JSONObject(video.toString()).put("filename", UHD).put("url", "/media/" + UHD);
        assertThrows(java.io.IOException.class, () -> PlayerAgent.validateAsset(image));
        assertTrue(offered.getJSONObject(0).has("uhd"));
    }

    @Test public void schemaFiveCachesVideoAndPosterAndReusesThemOffline() throws Exception {
        publish("video", PlayerAgent.sha256(image));
        JSONObject manifest = response.getJSONObject("manifest");
        JSONObject poster = manifest.getJSONArray("assets").getJSONObject(0);
        poster.put("id", "clip-poster").put("kind", "image").put("bytes", image.length);
        JSONObject video = new JSONObject().put("id", "clip").put("kind", "video")
                .put("filename", VIDEO).put("url", "/media/" + VIDEO).put("bytes", image.length)
                .put("sha256", PlayerAgent.sha256(image)).put("poster", new JSONObject(poster.toString()));
        manifest.put("schemaVersion", 5).getJSONArray("assets").put(video);
        PlayerAgent player = agent(); player.tick(); player.tick();
        assertEquals(2, mediaRequests.get());
        assertEquals(5, new JSONObject(player.snapshot()).getJSONObject("manifest").getInt("schemaVersion"));
        assertArrayEquals(image, Files.readAllBytes(new java.io.File(player.media, VIDEO).toPath()));
        status = 503;
        PlayerAgent restarted = agent(); restarted.tick();
        assertEquals(5, new JSONObject(restarted.snapshot()).getJSONObject("manifest").getInt("schemaVersion"));
        assertEquals(2, mediaRequests.get());
        assertTrue(new java.io.File(restarted.media, FILE).isFile());
    }

    @Test public void fullCacheReleasesOutgoingMediaWhenIncomingFitsAlone() throws Exception {
        publish("current", PlayerAgent.sha256(image));
        PlayerAgent player = agent(); player.tick();
        java.io.File active = new java.io.File(player.media, FILE);
        try (java.io.RandomAccessFile sparse = new java.io.RandomAccessFile(active, "rw")) {
            sparse.setLength(PlayerAgent.CACHE_LIMIT - 4);
        }
        publish("incoming", PlayerAgent.sha256(image));
        JSONObject asset = response.getJSONObject("manifest").getJSONArray("assets").getJSONObject(0);
        asset.put("filename", VIDEO).put("url", "/media/" + VIDEO).put("bytes", image.length);
        player.tick();
        // Old and new do not fit together, but the new publication alone does: switch.
        assertEquals("incoming", new JSONObject(player.snapshot()).getJSONObject("manifest").getString("revision"));
        assertEquals(2, mediaRequests.get());
        assertFalse(active.exists());
        assertArrayEquals(image, Files.readAllBytes(new java.io.File(player.media, VIDEO).toPath()));
        assertEquals(0, player.media.listFiles((dir, name) -> name.endsWith(".part")).length);
    }

    @Test public void fullCacheKeepsCurrentPublicationWhenIncomingCannotFit() throws Exception {
        publish("current", PlayerAgent.sha256(image));
        PlayerAgent player = agent(); player.tick();
        java.io.File active = new java.io.File(player.media, FILE);
        try (java.io.RandomAccessFile sparse = new java.io.RandomAccessFile(active, "rw")) {
            sparse.setLength(PlayerAgent.CACHE_LIMIT - 4);
        }
        publish("incoming", PlayerAgent.sha256(image));
        JSONObject video = new JSONObject().put("filename", VIDEO).put("url", "/media/" + VIDEO)
                .put("bytes", image.length).put("sha256", PlayerAgent.sha256(image));
        response.getJSONObject("manifest").getJSONArray("assets").put(video);
        player.tick();
        assertEquals("current", new JSONObject(player.snapshot()).getJSONObject("manifest").getString("revision"));
        assertEquals(1, mediaRequests.get());
        assertTrue(active.exists());
        assertFalse(new java.io.File(player.media, VIDEO).exists());
    }

    @Test public void unchangedSyncDoesNotRewriteState() throws Exception {
        publish("one", PlayerAgent.sha256(image));
        PlayerAgent player = agent(); player.tick();
        java.io.File state = new java.io.File(player.directory, "state.json");
        assertTrue(state.setLastModified(1_000_000L));
        player.tick();
        assertEquals(1_000_000L, state.lastModified());
        response.put("blank", true);
        player.tick();
        assertNotEquals(1_000_000L, state.lastModified());
    }

    @Test public void snapshotFlagsMatchVisibleState() throws Exception {
        PlayerAgent player = agent();
        assertFalse(player.snapshotState().approved);
        publish("one", PlayerAgent.sha256(image));
        response.put("blank", true);
        player.tick();
        PlayerAgent.Snapshot snapshot = player.snapshotState();
        assertTrue(snapshot.approved);
        assertTrue(snapshot.blank);
        assertEquals(snapshot.json, player.snapshot());
    }

    @Test public void noticeIsSentOnlyWhileThereIsNoSyncError() throws Exception {
        PlayerAgent player = agent();
        player.setNotice(() -> "Player restarted. Last stop: the app crashed.");
        player.tick();
        assertEquals("Player restarted. Last stop: the app crashed.", lastRequest.getString("error"));
        player.setNotice(() -> null);
        player.tick();
        assertTrue(lastRequest.isNull("error"));
    }

    @Test public void playbackReportTimestampAdvancesOnlyForValidReports() throws Exception {
        PlayerAgent player = agent();
        assertEquals(0, player.lastPlaybackReport());
        player.reportPlayback("{\"phase\":\"bogus\"}");
        assertEquals(0, player.lastPlaybackReport());
        player.reportPlayback("{\"phase\":\"playing\"}");
        assertTrue(player.lastPlaybackReport() != 0);
    }

    @Test public void proxyFailurePreservesPairingButExplicitRevocationClearsIt() throws Exception {
        publish("one", PlayerAgent.sha256(image));
        PlayerAgent player = agent(); player.tick();
        status = 401; unauthorizedCode = "ACCESS_DENIED"; player.tick();
        assertTrue(new JSONObject(player.snapshot()).getBoolean("approved"));
        unauthorizedCode = "DEVICE_CREDENTIALS_INVALID"; player.tick();
        assertFalse(new JSONObject(player.snapshot()).optBoolean("approved"));
        status = 200; player.tick();
        assertEquals(2, enrollments.get());
    }

    @Test public void acknowledgesCommandsOnceAndReportsUnsupportedReboot() throws Exception {
        publish("one", PlayerAgent.sha256(image));
        response.put("command", new JSONObject().put("id", "command-1").put("type", "reboot"));
        PlayerAgent player = agent(); player.tick();
        assertTrue(new JSONObject(player.snapshot()).getString("error").contains("reboot"));
        player.tick();
        assertEquals("command-1", lastRequest.getString("commandAck"));
        assertEquals(1, new JSONObject(player.snapshot()).getLong("generation"));
    }

    @Test public void serverChangesNeverReuseCredentialsOrContent() throws Exception {
        PlayerAgent player = agent(); player.tick();
        PlayerAgent other = new PlayerAgent(temp.getRoot(), "https://example.invalid", "Other", "0.10.1");
        assertNotEquals(player.directory, other.directory);
        assertFalse(new JSONObject(other.snapshot()).has("code"));
    }

    @Test public void validatesOriginsPathsAndResponseSizes() throws Exception {
        assertEquals("https://example.com", PlayerAgent.normalizeServer(" https://EXAMPLE.com:443/ "));
        for (String value : new String[]{"file:///etc/passwd", "https://user:pass@example.com", "https://example.com/path", "https://example.com?token=x", "https://example.com#x", "http://example.com:99999"}) {
            assertThrows(IllegalArgumentException.class, () -> PlayerAgent.normalizeServer(value));
        }
        publish("one", PlayerAgent.sha256(image));
        JSONObject asset = response.getJSONObject("manifest").getJSONArray("assets").getJSONObject(0);
        asset.put("url", "https://evil.example/steal");
        assertThrows(java.io.IOException.class, () -> PlayerAgent.validateAsset(asset));
        assertThrows(java.io.IOException.class, () -> PlayerAgent.readBounded(new java.io.ByteArrayInputStream(new byte[10]), 9));
    }

    @Test public void telemetryIsValidatedAndForwarded() throws Exception {
        PlayerAgent player = agent();
        player.reportPlayback("{\"phase\":\"playing\",\"slideId\":\"slide-1\",\"preparationMs\":12,\"extra\":\"ignored\"}");
        player.tick();
        assertEquals("playing", lastRequest.getJSONObject("playback").getString("phase"));
        assertFalse(lastRequest.getJSONObject("playback").has("extra"));
        player.reportPlayback("{\"phase\":\"invalid\"}"); player.tick();
        assertEquals("playing", lastRequest.getJSONObject("playback").getString("phase"));
    }

    @Test public void weatherRetainsCachedForecastDuringServerWarmup() throws Exception {
        JSONObject old = new JSONObject("{\"weather\":{\"point\":{\"periods\":[{\"name\":\"Today\"}],\"fetchedAt\":1,\"observation\":{\"temperature\":20}}}}");
        JSONObject next = new JSONObject("{\"weather\":{\"point\":{\"periods\":[],\"observation\":null}}}");
        PlayerAgent.mergeWeather(next, old);
        assertEquals("stale", next.getJSONObject("weather").getJSONObject("point").getString("status"));
        assertEquals(1, next.getJSONObject("weather").getJSONObject("point").getJSONArray("periods").length());
    }
}
