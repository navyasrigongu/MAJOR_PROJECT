import assert from 'node:assert/strict';
import test from 'node:test';
import {
  charNgramCosineSimilarity,
  computeCER,
  computeHybridScore,
  computeMRR,
  computeNDCGAtK,
  computePrecisionAtK,
  computeProfilePRF,
  computeRecallAtK,
  computeWER,
  cosineSimilarity,
  extractProfileFromTranscriptVocabulary,
  getDistanceBetweenLocationsKm,
  haversineDistanceKm,
} from '../shared/math.ts';
import { generateSyntheticDataset } from '../shared/syntheticData.ts';

test('cosineSimilarity computes exact vector similarity and guards zero vectors', () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 2]), 0);
  assert.ok(Math.abs(cosineSimilarity([1, 1], [1, 0]) - Math.SQRT1_2) < 1e-9);
});

test('haversineDistanceKm computes realistic Hyderabad locality distance', () => {
  assert.equal(haversineDistanceKm(17.4483, 78.3915, 17.4483, 78.3915), 0);
  const d = getDistanceBetweenLocationsKm('Madhapur', 'Gachibowli');
  assert.ok(d !== null && d > 3.5 && d < 6.0, `Expected ~4.6 km, got ${d}`);
});

test('computeHybridScore enforces research formula R = 0.40S + 0.20E + 0.00L + 0.40W', () => {
  const res = computeHybridScore({
    semanticRaw: 0.75,
    workerExperience: 3,
    requiredExperience: 3,
    distanceKm: 4.6,
    offeredWage: 20000,
    expectedWage: 20000,
    workerSkills: ['Driving'],
    jobSkills: ['Driving', 'Navigation'],
  });
  // Expected: 0.4*0.75 + 0.2*1.0 + 0.0*exp(-0.46) + 0.4*1.0 = 0.3 + 0.2 + 0 + 0.4 = 0.9
  assert.equal(res.finalScore, 0.9);
  assert.equal(res.matchPercentage, 90);
  assert.equal(res.weightsRenormalized, false);
  assert.deepEqual(res.matchingSkills, ['Driving']);
});

test('computeHybridScore excludes missing optional components and renormalizes weights', () => {
  const res = computeHybridScore({
    semanticRaw: 0.8,
    workerExperience: null,
    requiredExperience: 2,
    distanceKm: null,
    offeredWage: 18000,
    expectedWage: null,
    workerSkills: [],
    jobSkills: [],
  });
  assert.equal(res.weightsRenormalized, true);
  assert.equal(res.finalScore, 0.8);
  assert.equal(res.matchPercentage, 80);
});

test('computeHybridScore handles requiredExperience = 0 as E = 1', () => {
  const res = computeHybridScore({
    semanticRaw: 0.5,
    workerExperience: 0,
    requiredExperience: 0,
    distanceKm: 0,
    offeredWage: 15000,
    expectedWage: 15000,
    workerSkills: [],
    jobSkills: [],
  });
  assert.equal(res.experience, 1);
  assert.equal(res.wage, 1);
});

test('multilingual vocabulary extractor handles English, Hindi, and Telugu without fabricating fields', () => {
  const en = extractProfileFromTranscriptVocabulary(
    'I am a driver. I have three years of experience. I live in Madhapur and expect a salary of 20000 rupees per month.',
    'en',
  );
  assert.equal(en.occupation, 'Driver');
  assert.equal(en.experience_years, 3);
  assert.equal(en.location, 'Madhapur');
  assert.equal(en.wage_expectation, 20000);
  assert.equal(en.name, null);

  const hi = extractProfileFromTranscriptVocabulary(
    'मुझे बिजली का काम आता है। मेरे पास तीन साल का अनुभव है। मैं माधापुर में रहता हूँ।',
    'hi',
  );
  assert.equal(hi.occupation, 'Electrician');
  assert.equal(hi.experience_years, 3);
  assert.equal(hi.location, 'Madhapur');
  assert.equal(hi.wage_expectation, null);

  const te = extractProfileFromTranscriptVocabulary(
    'నాకు ప్లంబింగ్ పని వచ్చు. నాకు మూడు సంవత్సరాల అనుభవం ఉంది. నేను మాదాపూర్‌లో ఉంటున్నాను.',
    'te',
  );
  assert.equal(te.occupation, 'Plumber');
  assert.equal(te.experience_years, 3);
  assert.equal(te.location, 'Madhapur');
  assert.equal(te.wage_expectation, null);
});

test('cross-lingual char n-gram similarity links Hindi electrical work to English Electrician', () => {
  const sim = charNgramCosineSimilarity('मुझे बिजली का काम आता है', 'Hiring Electrician for wiring and switchboard repair');
  const unrelated = charNgramCosineSimilarity('मुझे बिजली का काम आता है', 'Looking for Cook for South Indian breakfast');
  assert.ok(sim > unrelated, `Expected Electrician similarity (${sim}) > Cook similarity (${unrelated})`);
});

test('evaluation metrics calculate exact WER, CER, P/R/F1, P@K, R@K, NDCG@K, MRR', () => {
  assert.equal(computeWER('i am a driver', 'i am a driver'), 0);
  assert.equal(computeWER('i am a driver', 'i am driver'), 0.25);
  assert.equal(computeCER('abc', 'axc'), 0.3333);

  const prf = computeProfilePRF(
    { occupation: 'Driver', experience_years: 3, location: 'Madhapur', skills: ['Driving'] },
    { occupation: 'Driver', experience_years: 3, location: 'Gachibowli', skills: ['Driving'] },
  );
  assert.equal(prf.precision, 0.75);
  assert.equal(prf.recall, 0.75);
  assert.equal(prf.f1, 0.75);

  const rel = new Set(['j1', 'j3']);
  assert.equal(computePrecisionAtK(['j1', 'j2', 'j3', 'j4', 'j5'], rel, 5), 0.4);
  assert.equal(computeRecallAtK(['j1', 'j2', 'j3', 'j4', 'j5'], rel, 5), 1);
  assert.equal(computeMRR(['j2', 'j3', 'j1'], rel), 0.5);
  assert.equal(computeNDCGAtK(['j1', 'j3', 'j2'], rel, 3), 1);
});

test('deterministic seed-42 synthetic dataset matches exact paper counts and language splits', () => {
  const ds = generateSyntheticDataset(42);
  assert.equal(ds.workers.length, 300);
  assert.equal(ds.jobs.length, 300);
  assert.equal(ds.workers.filter((w) => w.language === 'English').length, 100);
  assert.equal(ds.workers.filter((w) => w.language === 'Hindi').length, 100);
  assert.equal(ds.workers.filter((w) => w.language === 'Telugu').length, 100);
  assert.equal(ds.jobs.filter((j) => j.language === 'English').length, 150);
  assert.equal(ds.jobs.filter((j) => j.language === 'Hindi').length, 75);
  assert.equal(ds.jobs.filter((j) => j.language === 'Telugu').length, 75);
});
