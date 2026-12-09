import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raycastVoxels, raySphere } from '../src/raycast.ts';

test('straight down hits the floor voxel', () => {
  const solid = (_ix: number, iy: number) => iy < 0;
  const hit = raycastVoxels(solid, 10, 100, 10, 0, -1, 0, 50);
  assert.ok(hit);
  assert.equal(hit.iy, -1);
  assert.equal(hit.t, 100);
});

test('horizontal ray hits the first wall voxel', () => {
  const solid = (ix: number) => ix >= 2;
  const hit = raycastVoxels(solid, 0, 10, 10, 1, 0, 0, 50);
  assert.ok(hit);
  assert.equal(hit.ix, 2);
  assert.equal(hit.t, 100);
});

test('max distance cuts the ray short', () => {
  const solid = (ix: number) => ix >= 2;
  const hit = raycastVoxels(solid, 0, 10, 10, 1, 0, 0, 50, 40);
  assert.equal(hit, null);
});

test('the starting voxel is not tested', () => {
  const solid = () => true;
  const hit = raycastVoxels(solid, 10, 10, 10, 1, 0, 0, 50, 10);
  assert.equal(hit, null);
});

test('ray against a sphere', () => {
  const t = raySphere(0, 0, 0, 0, 0, -1, 0, 0, -100, 10);
  assert.equal(t, 90);
});

test('ray misses a sphere to the side', () => {
  assert.equal(raySphere(0, 0, 0, 0, 0, -1, 100, 0, -100, 10), null);
});
