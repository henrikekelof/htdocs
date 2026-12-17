const PLAYER_SEPARATOR = '|';

const getList = (params, key) => {
   if (!params.has(key)) {
      return null;
   }

   return (params.get(key) || '').split(PLAYER_SEPARATOR);
};

const getParams = () => new URLSearchParams(window.location.search);

const toUrlNumberValue = (value) => String(value).replace('.', ',');

export const readHcpState = () => {
   const params = getParams();
   const courseId = params.get('course') || '';
   const names = params.has('name')
      ? params.getAll('name')
      : getList(params, 'names');
   const handicaps = getList(params, 'hcps');
   const playerCount = Math.max(names?.length || 0, handicaps?.length || 0);

   return {
      courseId,
      teeIndex: params.get('tee') || '',
      courseRating: !courseId && params.has('cr') ? params.get('cr') : null,
      slopeRating:
         !courseId && params.has('slope') ? params.get('slope') : null,
      par: !courseId && params.has('par') ? params.get('par') : null,
      format: params.get('format') || '',
      customAllowance: params.get('allowance'),
      players: Array.from({ length: playerCount }, (_, index) => ({
         name: names && index in names ? names[index] : null,
         handicap: handicaps && index in handicaps ? handicaps[index] : null,
      })),
   };
};

export const updateHcpState = (patch) => {
   const state = {
      ...readHcpState(),
      ...patch,
   };
   const params = new URLSearchParams();

   const courseParams = [
      ['course', state.courseId],
      ['tee', state.teeIndex],
      ['format', state.format],
   ];
   const manualCourseParams = [
      ['cr', state.courseRating],
      ['slope', state.slopeRating],
      ['par', state.par],
   ];

   courseParams.forEach(([key, value]) => {
      if (value) {
         params.set(key, value);
      }
   });

   const numberParams = [
      ['allowance', state.customAllowance],
      ...(!state.courseId ? manualCourseParams : []),
   ];
   numberParams.forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
         params.set(key, toUrlNumberValue(value));
      }
   });

   if (Array.isArray(state.players)) {
      const names = state.players.map(({ name }) => name || '');
      const handicaps = state.players.map(({ handicap }) =>
         handicap ? toUrlNumberValue(handicap) : ''
      );

      if (names.some((name) => name.includes(PLAYER_SEPARATOR))) {
         names.forEach((name) => params.append('name', name));
      } else if (state.players.some(({ name }) => typeof name === 'string')) {
         params.set('names', names.join(PLAYER_SEPARATOR));
      }

      if (state.players.some(({ handicap }) => typeof handicap === 'string')) {
         params.set('hcps', handicaps.join(PLAYER_SEPARATOR));
      }
   }

   const query = params.toString().replaceAll('%2C', ',');
   window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
   );
};
