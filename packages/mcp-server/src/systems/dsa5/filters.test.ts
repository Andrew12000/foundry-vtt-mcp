import { describe, it, expect } from 'vitest';
import { matchesDSA5Filters, isValidDSA5Species, isValidExperienceLevel } from './filters.js';
import type { DSA5Filters } from './filters.js';

const testCreature = {
  id: 'test-goblin-1',
  name: 'Goblin Krieger',
  type: 'character',
  systemData: {
    level: 2,
    species: 'goblin',
    culture: 'Bergstamm',
    size: 'small',
    hasSpells: false,
    experiencePoints: 1200
  }
};

const testSpellcaster = {
  id: 'test-magier-1',
  name: 'Elf Magier',
  type: 'character',
  systemData: {
    level: 5,
    species: 'elf',
    culture: 'Auelfen',
    size: 'medium',
    hasSpells: true,
    experiencePoints: 4000
  }
};

describe('matchesDSA5Filters', () => {
  it('matches exact level', () => {
    const filter: DSA5Filters = { level: 2 };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(true);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(false);
  });

  it('matches level range', () => {
    const filter: DSA5Filters = { level: { min: 2, max: 5 } };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(true);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(true);
  });

  it('matches species', () => {
    const filter: DSA5Filters = { species: 'goblin' };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(true);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(false);
  });

  it('matches hasSpells flag', () => {
    const filter: DSA5Filters = { hasSpells: true };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(false);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(true);
  });

  it('matches combined filters (level range + size + hasSpells)', () => {
    const filter: DSA5Filters = {
      level: { min: 1, max: 3 },
      size: 'small',
      hasSpells: false
    };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(true);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(false);
  });

  it('matches experience-point range', () => {
    const filter: DSA5Filters = { experiencePoints: { min: 1000, max: 2000 } };
    expect(matchesDSA5Filters(testCreature, filter)).toBe(true);
    expect(matchesDSA5Filters(testSpellcaster, filter)).toBe(false);
  });
});

describe('validation helpers', () => {
  it('accepts known species and rejects unknown', () => {
    expect(isValidDSA5Species('goblin')).toBe(true);
    expect(isValidDSA5Species('unicorn')).toBe(false);
  });

  it('accepts experience levels 1-7 and rejects outside the range', () => {
    expect(isValidExperienceLevel(3)).toBe(true);
    expect(isValidExperienceLevel(0)).toBe(false);
    expect(isValidExperienceLevel(8)).toBe(false);
  });
});
