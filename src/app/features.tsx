/**
 * The one list of built-in features. Each import registers itself (pack kinds, sections, renderers).
 * Later phases add a line here for learning, the arcade, the store and so on.
 */
import '@/world/catalog';
import '@/companion/Companion';
import { sections } from './sections';
import { Home } from '@/screens/home/Home';
import { Parent } from '@/screens/parent/Parent';
import { ComingSoon } from '@/screens/placeholder/ComingSoon';

sections.register('home', { id: 'home', label: 'בית', icon: 'home', order: 10, component: Home });
sections.register('map', {
  id: 'map',
  label: 'מפה',
  icon: 'map',
  order: 20,
  component: () => <ComingSoon title="מפת הלמידה" line="כאן יופיעו כל הנושאים במתמטיקה, אנגלית, חשיבה ופיזיקה. {me} {c:מכין|מכינה} אותם בשבילך." />
});
sections.register('games', {
  id: 'games',
  label: 'משחקים',
  icon: 'games',
  order: 30,
  component: () => <ComingSoon title="משחקים" line="Number Burst 2 ועוד משחקים בדרך. משחקים בעזרת כרטיסים שמרוויחים ממשימות." />
});
sections.register('store', {
  id: 'store',
  label: 'חנות',
  icon: 'store',
  order: 40,
  component: () => <ComingSoon title="החנות" line="בגדים, אוכל, צעצועים ורהיטים בשביל {me}. בקרוב אפשר יהיה למדוד לפני שקונים." />
});
sections.register('parent', { id: 'parent', label: 'הורים', icon: 'lock', order: 90, component: Parent, scrolls: true });
