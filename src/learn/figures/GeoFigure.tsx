import { figures, type FigureProps } from './registry';
import { GeoDraw } from './GeoDraw';

/** Geometry question pictures; the data comes straight from the geo generator. */
function GeoFigure({ figure: f }: FigureProps) {
  const nums = (s: unknown) => String(s).split(',').map(Number);
  const grid = f.grid ? nums(f.grid) : null;
  const box = f.box ? nums(f.box) : null;
  return (
    <GeoDraw
      pts={f.pts as string | undefined}
      labels={f.labels as string | undefined}
      angles={f.angles as string | undefined}
      rightAngles={!!f.rightAngles}
      heightLabel={f.heightLabel as string | undefined}
      circle={f.circle as number | undefined}
      radius={f.radius as string | undefined}
      diameter={f.diameter as string | undefined}
      angle={f.angle !== undefined ? { deg: Number(f.angle), turn: Number(f.turn ?? 0) } : undefined}
      grid={grid ? { w: grid[0], h: grid[1], cw: grid[2], ch: grid[3] } : undefined}
      box={box ? { l: box[0], w: box[1], h: box[2] } : undefined}
    />
  );
}

figures.register('geo', GeoFigure);
