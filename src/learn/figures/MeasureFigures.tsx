import { figures, type FigureProps } from './registry';
import { Clock, Coins, Ruler } from './MeasureDraw';

figures.register('clock', ({ figure }: FigureProps) => <Clock h={Number(figure.h)} m={Number(figure.m)} />);
figures.register('ruler', ({ figure }: FigureProps) => <Ruler a={Number(figure.a)} b={Number(figure.b)} max={Number(figure.max)} />);
figures.register('coins', ({ figure }: FigureProps) => <Coins coins={String(figure.coins).split(',').map(Number)} />);
