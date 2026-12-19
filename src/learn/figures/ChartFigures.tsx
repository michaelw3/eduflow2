import { figures, type FigureProps } from './registry';
import { Bag, Bars } from './ChartDraw';

const list = (v: unknown) => String(v ?? '').split(',').filter((x) => x !== '');

figures.register('bars', ({ figure }: FigureProps) => <Bars labels={list(figure.labels)} values={list(figure.values).map(Number)} scale={Number(figure.scale ?? 1)} />);
figures.register('bag', ({ figure }: FigureProps) => <Bag colors={list(figure.colors)} counts={list(figure.counts).map(Number)} />);
