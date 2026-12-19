import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from '@/core/data/repo';
import { EduFlowDB } from '@/core/data/db';
import * as state from '@/app/state';

let n = 0;
beforeEach(async () => {
  state.useRepoForTests(new LocalRepo(new EduFlowDB(`test-${++n}`)));
  await state.boot();
});

describe('family setup', () => {
  it('runs the onboarding data flow and logs every change', async () => {
    expect(state.family.value).toBeNull();
    await state.createFamily('4321');
    const child = await state.addChild({ name: ' נועה ', addressing: 'f', age: 8, grade: 3 });
    expect(child.name).toBe('נועה');
    await state.chooseCompanion(child.id, 'zik');
    await state.finishOnboarding();

    expect(state.activeChild.value?.companionId).toBe('zik');
    expect(state.activeChild.value?.ownedCompanions).toEqual(['zik']);
    expect(await state.checkParentPassword('4321')).toBe(true);
    expect(await state.checkParentPassword('0000')).toBe(false);

    const events = await state.getRepo().events();
    expect(events.map((e) => e.type)).toEqual(['family.created', 'child.created', 'child.companionChosen', 'family.onboardingDone']);
    expect(events.every((e) => e.synced === 0 && e.deviceId)).toBe(true);
  });

  it('survives a restart (data is stored, not in memory)', async () => {
    await state.createFamily('4321');
    await state.addChild({ name: 'דן', addressing: 'm', age: 10, grade: 5 });
    state.family.value = null;
    state.children.value = [];
    await state.boot();
    expect(state.family.value).not.toBeNull();
    expect(state.children.value[0].name).toBe('דן');
  });

  it('changes the password, supports several children and wipes on request', async () => {
    await state.createFamily('4321');
    const a = await state.addChild({ name: 'א', addressing: 'm', age: 7, grade: 2 });
    const b = await state.addChild({ name: 'ב', addressing: 'f', age: 12, grade: 7 });
    expect(state.activeChild.value?.id).toBe(b.id);
    await state.setActiveChild(a.id);
    expect(state.activeChild.value?.id).toBe(a.id);
    await state.removeChild(a.id);
    expect(state.children.value.map((c) => c.id)).toEqual([b.id]);

    await state.changeParentPassword('9999');
    expect(await state.checkParentPassword('9999')).toBe(true);

    await state.wipeEverything();
    await state.boot();
    expect(state.family.value).toBeNull();
    expect(state.children.value).toEqual([]);
  });
});
