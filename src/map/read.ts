import { z } from 'zod';
import { type Language, readText } from '../text/index.ts';

export type MapName = 'platform' | 'site';

export const readMap = (map: MapName, language: Language, folder?: string) => ({
  ...readText(
    `maps/${map}.yaml`,
    language,
    ({ text }) =>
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
    folder,
  ),
  labels: readText(
    'pages/map.yaml',
    language,
    ({ text }) => z.strictObject({ inPlace: text, next: text, hint: text }),
    folder,
  ),
});

export type Plane = ReturnType<typeof readMap>['planes'][number];
