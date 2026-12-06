import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOOTH_ANATOMY_PARTS,
  evaluateMolarCuspHeight,
  getAnatomyPartById,
  getRecommendedViewMode,
  getVisibleHotspotsForMode,
} from './toothAnatomy';

test('contains all 10 required anatomical tooth structures in order', () => {
  assert.equal(TOOTH_ANATOMY_PARTS.length, 10);
  const expectedNames = [
    'Enamel',
    'Dentin',
    'Pulp',
    'Pulp Chamber',
    'Root Canals',
    'Cementum',
    'Periodontal Ligament',
    'Gingiva',
    'Crown',
    'Root',
  ];
  assert.deepEqual(
    TOOTH_ANATOMY_PARTS.map((p) => p.name),
    expectedNames,
  );
  for (const part of TOOTH_ANATOMY_PARTS) {
    assert.ok(part.shortSummary.length > 10);
    assert.ok(part.clinicalDetail.length > 40);
  }
});

test('selecting an internal structure automatically recommends cutaway view', () => {
  assert.equal(getRecommendedViewMode('pulp-chamber', 'external'), 'cutaway');
  assert.equal(getRecommendedViewMode('dentin', 'external'), 'cutaway');
  assert.equal(getRecommendedViewMode('root-canals', 'external'), 'cutaway');
  assert.equal(getRecommendedViewMode('periodontal-ligament', 'external'), 'cutaway');
  assert.equal(getRecommendedViewMode('enamel', 'external'), 'external');
  assert.equal(getRecommendedViewMode('enamel', 'cutaway'), 'cutaway');
});

test('hotspot visibility respects external vs cutaway mode and layer filters', () => {
  const externalAll = getVisibleHotspotsForMode('external', 'all');
  assert.ok(externalAll.every((p) => !p.requiresCutaway));
  assert.ok(externalAll.some((p) => p.id === 'enamel'));
  assert.ok(externalAll.some((p) => p.id === 'gingiva'));
  assert.ok(!externalAll.some((p) => p.id === 'pulp'));

  const cutawayAll = getVisibleHotspotsForMode('cutaway', 'all');
  assert.equal(cutawayAll.length, 10);

  const internalOnly = getVisibleHotspotsForMode('cutaway', 'internal');
  assert.equal(internalOnly.length, 4);
  assert.equal(getAnatomyPartById('pulp').name, 'Pulp');
});

test('molar cusp surface forms realistic peaks around a recessed central fossa', () => {
  const centerFossa = evaluateMolarCuspHeight(0, 0);
  const mbCusp = evaluateMolarCuspHeight(-0.44, 0.36);
  const dbCusp = evaluateMolarCuspHeight(0.42, 0.35);
  const mlCusp = evaluateMolarCuspHeight(-0.42, -0.36);
  const dlCusp = evaluateMolarCuspHeight(0.40, -0.34);

  assert.ok(mbCusp > centerFossa + 0.35, 'mesiobuccal cusp must rise clearly above central fossa');
  assert.ok(dbCusp > centerFossa + 0.32, 'distobuccal cusp must rise clearly above central fossa');
  assert.ok(mlCusp > centerFossa + 0.32, 'mesiolingual cusp must rise clearly above central fossa');
  assert.ok(dlCusp > centerFossa + 0.30, 'distolingual cusp must rise clearly above central fossa');
});
