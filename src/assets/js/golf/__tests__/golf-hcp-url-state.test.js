import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
   readHcpState,
   updateHcpState,
} from '../../utils/golf-hcp-url-state.js';

const setWindowLocation = (url) => {
   const currentUrl = new URL(url);
   const historyCalls = [];

   globalThis.window = {
      location: {
         pathname: currentUrl.pathname,
         search: currentUrl.search,
         hash: currentUrl.hash,
      },
      history: {
         replaceState: (...args) => {
            historyCalls.push(args);

            const nextUrl = new URL(args[2], currentUrl.origin);
            globalThis.window.location.pathname = nextUrl.pathname;
            globalThis.window.location.search = nextUrl.search;
            globalThis.window.location.hash = nextUrl.hash;
         },
      },
   };

   return historyCalls;
};

afterEach(() => {
   delete globalThis.window;
});

describe('golf handicap URL state', () => {
   it('reads handicap calculator state from URL parameters', () => {
      setWindowLocation(
         'https://example.test/golf/hcp/?course=orebro-city&tee=2&cr=70%2C8&slope=129&par=72&format=scramble2&allowance=50&names=Anna%7CBob&hcps=18%2C4%7C%2B2%2C1#hcp'
      );

      assert.deepEqual(readHcpState(), {
         courseId: 'orebro-city',
         teeIndex: '2',
         courseRating: null,
         slopeRating: null,
         par: null,
         format: 'scramble2',
         customAllowance: '50',
         players: [
            { name: 'Anna', handicap: '18,4' },
            { name: 'Bob', handicap: '+2,1' },
         ],
      });
   });

   it('updates URL parameters without navigating away from the page', () => {
      const historyCalls = setWindowLocation(
         'https://example.test/golf/hcp/?course=orebro-city&tee=2&cr=70%2C8&slope=129&par=72#hcp'
      );

      updateHcpState({
         format: 'scramble3',
         customAllowance: null,
         players: [
            { name: 'Anna', handicap: '18,4' },
            { name: 'Bo', handicap: '11' },
            { name: '', handicap: '7,2' },
         ],
      });

      assert.equal(historyCalls.length, 1);
      assert.deepEqual(historyCalls[0].slice(0, 2), [{}, '']);
      assert.match(historyCalls[0][2], /hcps=18,4%7C11%7C7,2/);
      assert.doesNotMatch(historyCalls[0][2], /18\.4|7\.2|%2C/);

      const updatedUrl = new URL(historyCalls[0][2], 'https://example.test');
      const params = updatedUrl.searchParams;

      assert.equal(updatedUrl.pathname, '/golf/hcp/');
      assert.equal(updatedUrl.hash, '#hcp');
      assert.equal(params.get('course'), 'orebro-city');
      assert.equal(params.get('tee'), '2');
      assert.equal(params.get('cr'), null);
      assert.equal(params.get('slope'), null);
      assert.equal(params.get('par'), null);
      assert.equal(params.get('format'), 'scramble3');
      assert.equal(params.get('allowance'), null);
      assert.equal(params.get('names'), 'Anna|Bo|');
      assert.equal(params.get('hcps'), '18,4|11|7,2');
   });

   it('keeps page defaults when manual course parameters are missing', () => {
      setWindowLocation('https://example.test/golf/hcp/');

      assert.deepEqual(readHcpState(), {
         courseId: '',
         teeIndex: '',
         courseRating: null,
         slopeRating: null,
         par: null,
         format: '',
         customAllowance: null,
         players: [],
      });
   });

   it('ignores manual course parameters when a course is selected', () => {
      setWindowLocation(
         'https://example.test/golf/hcp/?course=orebro-city&tee=2&cr=70%2C8&slope=129&par=72'
      );

      const state = readHcpState();

      assert.equal(state.courseId, 'orebro-city');
      assert.equal(state.teeIndex, '2');
      assert.equal(state.courseRating, null);
      assert.equal(state.slopeRating, null);
      assert.equal(state.par, null);
   });

   it('preserves empty inputs and names containing the old separator', () => {
      setWindowLocation('https://example.test/golf/hcp/');
      const players = [
         { name: 'Anna | Åke', handicap: '+2,1' },
         { name: '', handicap: '' },
      ];

      updateHcpState({
         players,
         customAllowance: '',
         courseRating: '',
      });

      const state = readHcpState();
      assert.deepEqual(state.players, players);
      assert.equal(state.customAllowance, '');
      assert.equal(state.courseRating, '');
   });
});
