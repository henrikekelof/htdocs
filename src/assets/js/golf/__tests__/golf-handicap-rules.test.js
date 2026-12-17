import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
   GAME_FORMATS,
   calculateGameFormat,
   calculateGameFormatFromHandicapIndexes,
   calculateCourseHandicap,
   calculatePlayingHandicap,
   calculateScrambleHandicap,
   parseHandicapValue,
} from '../../utils/golf-handicap-rules.js';

describe('golf handicap rules', () => {
   it('calculates WHS Course Handicap from HI, Slope, Course Rating and Par', () => {
      const courseHandicap = calculateCourseHandicap({
         handicapIndex: 18,
         courseRating: 69.1,
         slopeRating: 123,
         par: 70,
      });

      assert.equal(Number(courseHandicap.toFixed(2)), 18.69);
   });

   it('applies allowance to unrounded Course Handicap as the final step', () => {
      const playingHandicap = calculatePlayingHandicap({
         handicapIndex: 10.51,
         courseRating: 72,
         slopeRating: 113,
         par: 72,
         allowance: 0.5,
      });

      assert.equal(playingHandicap, 5);
   });

   it('parses comma decimals and plus handicaps', () => {
      assert.equal(parseHandicapValue('18,4'), 18.4);
      assert.equal(parseHandicapValue('+2,5'), -2.5);
   });

   it('rejects empty handicap values', () => {
      assert.equal(Number.isNaN(parseHandicapValue('')), true);
      assert.equal(Number.isNaN(parseHandicapValue('   ')), true);
      assert.equal(Number.isNaN(parseHandicapValue('+')), true);
   });

   it('calculates 2-player scramble from lowest to highest playing handicap', () => {
      const result = calculateScrambleHandicap([20, 8]);

      assert.equal(result.unrounded, 8);
      assert.equal(result.rounded, 8);
      assert.deepEqual(result.allowances, [0.5, 0.2]);
   });

   it('calculates individual match from the lowest course handicap', () => {
      const result = calculateGameFormat(GAME_FORMATS.individualMatch, [13, 8]);

      assert.deepEqual(
         result.rows.map(({ label, playing, matchStrokes }) => [
            label,
            playing,
            matchStrokes,
         ]),
         [
            ['B', 8, 0],
            ['A', 13, 5],
         ]
      );
   });

   it('calculates individual stroke play with 95% allowance', () => {
      const result = calculateGameFormat(GAME_FORMATS.individualStroke, [20]);

      assert.equal(result.rows[0].allowance, 0.95);
      assert.equal(result.rows[0].playing, 19);
   });

   it('calculates custom allowance for one player', () => {
      const result = calculateGameFormat(
         { ...GAME_FORMATS.customAllowance, allowances: [0.75] },
         [20]
      );

      assert.equal(result.rows[0].allowance, 0.75);
      assert.equal(result.rows[0].playing, 15);
   });

   it('calculates 3-player scramble from decimal sum rounded once', () => {
      const result = calculateScrambleHandicap([20, 4, 10]);

      assert.equal(Number(result.unrounded.toFixed(2)), 5.2);
      assert.equal(result.rounded, 5);
      assert.deepEqual(result.allowances, [0.3, 0.2, 0.1]);
   });

   it('calculates 4-player scramble from decimal sum rounded once', () => {
      const result = calculateScrambleHandicap([24, 2, 13, 7]);

      assert.equal(Number(result.unrounded.toFixed(2)), 3.95);
      assert.equal(result.rounded, 4);
      assert.deepEqual(result.allowances, [0.2, 0.15, 0.1, 0.05]);
   });

   it('calculates greensome from lower and higher handicap', () => {
      const result = calculateGameFormat(GAME_FORMATS.greensome, [20, 8]);

      assert.equal(Number(result.unrounded.toFixed(2)), 12.8);
      assert.equal(result.rounded, 13);
      assert.deepEqual(
         result.rows.map(({ label, allowance }) => [label, allowance]),
         [
            ['B', 0.6],
            ['A', 0.4],
         ]
      );
   });

   it('calculates four-ball stroke for two players without sorting', () => {
      const result = calculateGameFormat(GAME_FORMATS.fourBallStroke, [20, 8]);

      assert.deepEqual(
         result.rows.map(({ label, playing }) => [label, playing]),
         [
            ['A', 17],
            ['B', 7],
         ]
      );
   });

   it('calculates four-ball match from the lowest reduced handicap', () => {
      const result = calculateGameFormat(
         GAME_FORMATS.fourBallMatch,
         [6, 9, 7, 14]
      );

      assert.deepEqual(
         result.rows.map(({ label, playing, matchStrokes }) => [
            label,
            playing,
            matchStrokes,
         ]),
         [
            ['A', 5, 0],
            ['C', 6, 1],
            ['B', 8, 3],
            ['D', 13, 8],
         ]
      );
   });

   it('calculates game formats from handicap index and course values', () => {
      const result = calculateGameFormatFromHandicapIndexes({
         format: GAME_FORMATS.greensome,
         handicapIndexes: [18, 10],
         courseRating: 69.1,
         slopeRating: 123,
         par: 70,
      });

      assert.deepEqual(
         result.rows.map(
            ({ label, handicapIndex, courseHandicap, allowance }) => [
               label,
               handicapIndex,
               courseHandicap,
               allowance,
            ]
         ),
         [
            ['B', 10, 10, 0.6],
            ['A', 18, 19, 0.4],
         ]
      );
      assert.equal(Number(result.unrounded.toFixed(2)), 13.47);
      assert.equal(result.rounded, 13);
   });

   it('applies the allowance before rounding in the calculator results', () => {
      const { rows } = calculateGameFormatFromHandicapIndexes({
         format: { ...GAME_FORMATS.customAllowance, allowances: [0.5] },
         handicapIndexes: [10.6],
         courseRating: 72,
         slopeRating: 113,
         par: 72,
      });

      assert.equal(rows[0].courseHandicap, 11);
      assert.equal(rows[0].playing, 5);
   });
});
