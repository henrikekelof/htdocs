export const GAME_FORMATS = {
   individualMatch: {
      label: 'Individuell match',
      players: 2,
      sortByHandicap: true,
      type: 'match',
      allowances: [1, 1],
   },
   individualStroke: {
      label: 'Individual stroke play',
      players: 1,
      sortByHandicap: false,
      type: 'player',
      allowances: [0.95],
   },
   customAllowance: {
      label: 'Egen handicaptilldelning',
      players: 1,
      sortByHandicap: false,
      type: 'player',
      allowances: [1],
      customAllowance: true,
   },
   scramble2: {
      label: 'Scramble 2 personer',
      players: 2,
      sortByHandicap: true,
      type: 'team',
      allowances: [0.5, 0.2],
   },
   scramble3: {
      label: 'Scramble 3 personer',
      players: 3,
      sortByHandicap: true,
      type: 'team',
      allowances: [0.3, 0.2, 0.1],
   },
   scramble4: {
      label: 'Scramble 4 personer',
      players: 4,
      sortByHandicap: true,
      type: 'team',
      allowances: [0.2, 0.15, 0.1, 0.05],
   },
   greensome: {
      label: 'Greensome',
      players: 2,
      sortByHandicap: true,
      type: 'team',
      allowances: [0.6, 0.4],
   },
   fourBallStroke: {
      label: 'Four-ball stroke',
      players: 2,
      sortByHandicap: false,
      type: 'player',
      allowances: [0.85, 0.85],
   },
   fourBallMatch: {
      label: 'Four-ball match',
      players: 4,
      sortByHandicap: true,
      teams: [
         ['A', 'B'],
         ['C', 'D'],
      ],
      type: 'match',
      allowances: [0.9, 0.9, 0.9, 0.9],
   },
};

export const roundToNearestStroke = (value) => Math.round(value);

export const calculateCourseHandicap = ({
   handicapIndex,
   courseRating,
   slopeRating,
   par,
}) => handicapIndex * (slopeRating / 113) + (courseRating - par);

export const calculatePlayingHandicap = ({
   handicapIndex,
   courseRating,
   slopeRating,
   par,
   allowance = 1,
}) =>
   roundToNearestStroke(
      calculateCourseHandicap({
         handicapIndex,
         courseRating,
         slopeRating,
         par,
      }) * allowance
   );

export const calculateScrambleHandicap = (playingHandicaps) => {
   const format = GAME_FORMATS[`scramble${playingHandicaps.length}`];

   if (!format) {
      throw new Error('Scramble requires 2, 3, or 4 playing handicaps.');
   }

   const result = calculateGameFormat(format, playingHandicaps);

   return {
      ...result,
      teamSize: format.players,
      sortedHandicaps: result.rows.map(({ handicap }) => handicap),
      allowances: format.allowances,
   };
};

export const calculateGameFormat = (format, handicaps) => {
   const players = handicaps.map((handicap, index) => ({
      index,
      label: String.fromCharCode(65 + index),
      handicap: Number(handicap),
   }));

   if (
      players.length !== format.players ||
      players.some(({ handicap }) => !Number.isFinite(handicap))
   ) {
      throw new Error(`${format.label} requires ${format.players} handicaps.`);
   }

   const calculationPlayers = format.sortByHandicap
      ? [...players].sort((a, b) => a.handicap - b.handicap)
      : players;

   const rows = calculationPlayers.map((player, index) => {
      const allowance = format.allowances[index];
      const unrounded = player.handicap * allowance;
      const playing = roundToNearestStroke(unrounded);

      return {
         ...player,
         allowance,
         unrounded,
         playing,
      };
   });

   const totalUnrounded = rows.reduce((sum, row) => sum + row.unrounded, 0);
   const lowestPlaying = Math.min(...rows.map(({ playing }) => playing));

   return {
      format,
      rows: rows.map((row) => ({
         ...row,
         matchStrokes: row.playing - lowestPlaying,
      })),
      unrounded: totalUnrounded,
      rounded: roundToNearestStroke(totalUnrounded),
   };
};

export const calculateGameFormatFromHandicapIndexes = ({
   format,
   handicapIndexes,
   courseRating,
   slopeRating,
   par,
}) => {
   const courseHandicaps = handicapIndexes.map((handicapIndex) =>
      calculateCourseHandicap({ handicapIndex, courseRating, slopeRating, par })
   );
   const result = calculateGameFormat(format, courseHandicaps);

   return {
      ...result,
      rows: result.rows.map((row) => ({
         ...row,
         handicapIndex: handicapIndexes[row.index],
         courseHandicap: roundToNearestStroke(row.handicap),
      })),
   };
};

export const parseHandicapValue = (value) => {
   if (typeof value !== 'string') {
      return Number(value);
   }

   const normalized = value.trim().replace(',', '.');

   if (normalized === '' || normalized === '+') {
      return Number.NaN;
   }

   if (normalized.startsWith('+')) {
      return -Number(normalized.slice(1));
   }

   return Number(normalized);
};
