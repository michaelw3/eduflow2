/** The learning feature: pack kind, generators, Learn pictures, screens and its home mission. */
import { effect } from '@preact/signals';
import './catalog';
import './generators';
import './widgets';
import './learn.css';
import { fullScreens, parentPanels, sections } from '@/app/sections';
import { LearnPanel } from './screens/LearnPanel';
import { missionSources } from '@/app/missions';
import { activeChild, ready } from '@/app/state';
import { Lesson } from './screens/Lesson';
import { TopicMap } from './screens/TopicMap';
import { refreshLearnState, todaysTopic } from './service';

fullScreens.register('lesson', Lesson);
if (import.meta.env.DEV)
  void import('./screens/WidgetGallery').then((m) => {
    fullScreens.register('widgets', m.WidgetGallery);
    fullScreens.register('widgets-q', m.QuestionGallery);
  });
sections.register('map', { id: 'map', label: 'מפה', icon: 'map', order: 20, component: TopicMap });
parentPanels.register('learn', { order: 20, component: LearnPanel });
missionSources.register('learn', {
  order: 10,
  pick: () => {
    const t = todaysTopic();
    return t ? { title: t.name, path: `/lesson/${t.id}` } : null;
  }
});

// Reload progress and coins whenever the app is ready or another child takes the phone.
effect(() => {
  if (ready.value && activeChild.value?.id) void refreshLearnState();
});
