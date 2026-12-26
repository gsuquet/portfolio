import { z } from 'zod';
import { type Language, readText } from '../text/index.ts';

export type MapName = 'platform' | 'site';

const readPlanes = (map: MapName, language: Language) =>
  readText(`maps/${map}.yaml`, language, ({ icon, text }) =>
    z.strictObject({
      planes: z
        .array(
          z.strictObject({
            title: text,
            note: text,
            aside: z.boolean().optional(),
            boxes: z
              .array(
                z.strictObject({
                  icon: icon.optional(),
                  name: text,
                  detail: text,
                  text,
                  repository: z.string().min(1).optional(),
                  planned: text.optional(),
                }),
              )
              .min(1),
          }),
        )
        .min(1),
    }),
  ).planes;

export const readMap = (map: MapName, language: Language) => {
  const labels = readText('pages/map.yaml', language, ({ text }) =>
    z.strictObject({ inPlace: text, next: text, hint: text }),
  );
  const planes = readPlanes(map, language).map(({ boxes, ...plane }) => ({
    ...plane,
    boxes: boxes.map((box) => ({ ...box, status: box.planned ?? labels.inPlace })),
  }));
  return { labels, planes };
};

export type Plane = ReturnType<typeof readMap>['planes'][number];
