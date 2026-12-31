import { newLayer, type Layer, type Slide } from './types';

// Starting points for "New slide → Templates". Text is starter text, so it
// is replaced on first edit like the default slide's headline.
export type SlideTemplate = {
  key: string;
  label: string;
  build: () => Pick<
    Slide,
    'name' | 'width' | 'height' | 'background' | 'layers'
  >;
};

const text = (patch: Partial<Layer>): Layer => ({
  ...newLayer('text'),
  starterText: true,
  ...patch,
});
const box = (patch: Partial<Layer>, fill: string): Layer => {
  const layer = newLayer('shape');
  return {
    ...layer,
    ...patch,
    shape: { ...layer.shape!, fill, outlineWidth: 0, cornerRadius: 24 },
  };
};

export const slideTemplates: SlideTemplate[] = [
  {
    key: 'blank',
    label: 'Blank',
    build: () => ({
      name: 'Untitled slide',
      width: 1920,
      height: 1080,
      background: '#ffffff',
      layers: [],
    }),
  },
  {
    key: 'announcement',
    label: 'Announcement',
    build: () => ({
      name: 'Announcement',
      width: 1920,
      height: 1080,
      background: '#17613d',
      layers: [
        text({
          x: 8,
          y: 22,
          width: 84,
          height: 34,
          text: 'Big news\ngoes here.',
          fontSize: 150,
          bold: true,
          color: '#ffffff',
        }),
        text({
          x: 8,
          y: 64,
          width: 70,
          height: 14,
          text: 'Add one line of detail people can read from across the room.',
          fontSize: 56,
          color: '#d9eee0',
        }),
      ],
    }),
  },
  {
    key: 'menu',
    label: 'Menu',
    build: () => ({
      name: 'Menu',
      width: 1920,
      height: 1080,
      background: '#fbf6ee',
      layers: [
        text({
          x: 6,
          y: 7,
          width: 88,
          height: 14,
          text: "Today's menu",
          fontSize: 110,
          bold: true,
          color: '#3b2a1a',
        }),
        ...[0, 1, 2, 3].map((row) =>
          text({
            x: 6,
            y: 28 + row * 16,
            width: 70,
            height: 12,
            text: ['Coffee', 'Tea', 'Pastry of the day', 'Sandwich'][row],
            fontSize: 64,
            color: '#3b2a1a',
          }),
        ),
        ...[0, 1, 2, 3].map((row) =>
          text({
            x: 78,
            y: 28 + row * 16,
            width: 16,
            height: 12,
            text: ['$3.00', '$2.50', '$4.00', '$8.50'][row],
            fontSize: 64,
            bold: true,
            align: 'right' as const,
            color: '#8a4b14',
          }),
        ),
      ],
    }),
  },
  {
    key: 'hours',
    label: 'Opening hours',
    build: () => ({
      name: 'Opening hours',
      width: 1920,
      height: 1080,
      background: '#ffffff',
      layers: [
        box({ x: 0, y: 0, width: 38, height: 100 }, '#1f3a5f'),
        text({
          x: 4,
          y: 30,
          width: 30,
          height: 40,
          text: 'Opening\nhours',
          fontSize: 120,
          bold: true,
          color: '#ffffff',
        }),
        text({
          x: 44,
          y: 20,
          width: 50,
          height: 60,
          text: 'Mon – Fri   8 am – 8 pm\nSaturday   9 am – 6 pm\nSunday   10 am – 4 pm',
          fontSize: 64,
          lineSpacing: 1.6,
          color: '#1f2a37',
        }),
      ],
    }),
  },
  {
    key: 'portrait',
    label: 'Portrait poster',
    build: () => ({
      name: 'Portrait poster',
      width: 1080,
      height: 1920,
      background: '#fff4e5',
      layers: [
        text({
          x: 8,
          y: 10,
          width: 84,
          height: 26,
          text: 'Headline\nfor a tall\nscreen',
          fontSize: 130,
          bold: true,
          color: '#3d2200',
        }),
        box({ x: 8, y: 42, width: 84, height: 30 }, '#f2c27b'),
        text({
          x: 8,
          y: 78,
          width: 84,
          height: 12,
          text: 'Supporting details go here.',
          fontSize: 60,
          color: '#5c3a12',
        }),
      ],
    }),
  },
];
