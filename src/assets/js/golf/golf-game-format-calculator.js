import {
   GAME_FORMATS,
   calculateGameFormatFromHandicapIndexes,
   parseHandicapValue,
} from '../utils/golf-handicap-rules.js';
import Collapse from 'bootstrap/js/dist/collapse';
import { readHcpState, updateHcpState } from '../utils/golf-hcp-url-state.js';

const FORMAT_ORDER = [
   'individualMatch',
   'individualStroke',
   'customAllowance',
   'scramble2',
   'scramble3',
   'scramble4',
   'greensome',
   'fourBallStroke',
   'fourBallMatch',
];

const formatNumber = (value, decimals = 1) =>
   new Intl.NumberFormat('sv-SE', {
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
   }).format(value);

const formatStroke = (value) => {
   const formatted = new Intl.NumberFormat('sv-SE', {
      maximumFractionDigits: 0,
   }).format(Math.abs(value));

   return value < 0 ? `+${formatted}` : formatted;
};

const formatExactHandicap = (value) => {
   const formatted = formatNumber(Math.abs(value), 1);

   return value < 0 ? `+${formatted}` : formatted;
};

const toNumberInputValue = (value) => String(value).replace(',', '.');

const setOptions = (select, options) => {
   select.replaceChildren(
      ...options.map((option) => {
         const optionEl = document.createElement('option');
         optionEl.value = option.value;
         optionEl.textContent = option.label;
         return optionEl;
      })
   );
};

const setSelectValue = (select, value) => {
   const option = [...select.options].find(({ value: optionValue }) => {
      return optionValue === value;
   });

   if (option) {
      select.value = value;
      return true;
   }

   return false;
};

const showAccordionPanel = (container, panelSelector) => {
   const panel = container.querySelector(panelSelector);

   if (!panel) {
      return;
   }

   Collapse.getOrCreateInstance(panel, { toggle: false }).show();
};

const renderSummary = ({ format, result, summaryEl }) => {
   if (format.type === 'team') {
      summaryEl.innerHTML = `
         <div class="handicap-calculator__summary">
            <div class="handicap-calculator__summary-metric">
               <span>Lag-HCP</span>
               <strong>${formatStroke(result.rounded)}</strong>
            </div>
            <p>Oavrundad summa: <strong>${formatNumber(result.unrounded, 2)}</strong></p>
         </div>
      `;
      return;
   }

   if (format.type === 'match') {
      summaryEl.innerHTML = `
         <div class="handicap-calculator__summary">
            <div class="handicap-calculator__summary-metric">
               <span>Matchbas</span>
               <strong>0</strong>
            </div>
            <p>Lägsta justerade spelhandicap sätts till 0. Övriga får differensen.</p>
         </div>
      `;
      return;
   }

   summaryEl.innerHTML = `
      <div class="handicap-calculator__summary">
         <div class="handicap-calculator__summary-metric">
            <span>Tilldelning</span>
            <strong>${formatNumber(format.allowances[0] * 100, 0)}%</strong>
         </div>
         <p>Resultatet visar avrundad justerad spelhandicap.</p>
      </div>
   `;
};

const renderRows = ({ format, playerNames, result, rowsEl, tableTitleEl }) => {
   const showContributions = format.type === 'team';
   const label =
      format.type === 'match'
         ? 'Slag i matchen'
         : format.type === 'player'
           ? 'Justerad spelhandicap'
           : 'Bidrag';

   if (tableTitleEl) {
      tableTitleEl.textContent = label;
   }

   const rows = result.rows.map((row) => {
      const tr = document.createElement('tr');
      const resultValue =
         format.type === 'match' ? row.matchStrokes : row.playing;
      const columns = [
         playerNames[row.index],
         ...(format.teams ? [`Lag ${Math.floor(row.index / 2) + 1}`] : []),
         formatExactHandicap(row.handicapIndex),
         formatStroke(row.courseHandicap),
         `${formatNumber(row.allowance * 100, 0)}%`,
         showContributions
            ? formatNumber(row.unrounded, 2)
            : formatStroke(resultValue),
      ];

      columns.forEach((value) => {
         tr.insertCell().textContent = value;
      });

      return tr;
   });

   rowsEl.replaceChildren(...rows);

   rowsEl
      .closest('[data-game-result]')
      ?.querySelectorAll('[data-game-unrounded]')
      .forEach((element) => {
         element.hidden = !showContributions;
      });

   rowsEl
      .closest('[data-game-result]')
      ?.querySelectorAll('[data-game-rounded]')
      .forEach((element) => {
         element.hidden = showContributions;
      });
};

const initGameFormatCalculator = (container) => {
   const formatSelect = container.querySelector('[data-game-format]');
   const playersEl = container.querySelector('[data-game-players]');
   const teamEls = [...container.querySelectorAll('[data-game-team]')];
   const playerRows = [...container.querySelectorAll('[data-game-player]')];
   const resultEl = container.querySelector('[data-game-result]');
   const summaryEl = container.querySelector('[data-game-summary]');
   const rowsEl = container.querySelector('[data-game-result-rows]');
   const tableEl = container.querySelector('[data-game-table]');
   const tableTitleEl = container.querySelector('[data-game-table-title]');
   const teamHeadingEl = container.querySelector('[data-game-team-heading]');
   const customAllowanceField = container.querySelector(
      '[data-game-custom-allowance-field]'
   );
   const customAllowanceInput = container.querySelector(
      '[data-game-custom-allowance]'
   );
   const calculationSummaryEl = container.querySelector(
      '[data-accordion-summary="calculation"]'
   );
   const savedState = readHcpState();
   let initialAccordionHandled = false;

   setOptions(
      formatSelect,
      FORMAT_ORDER.map((key) => ({
         label: GAME_FORMATS[key].label,
         value: key,
      }))
   );

   setSelectValue(formatSelect, savedState.format);

   if (savedState.customAllowance !== null) {
      customAllowanceInput.value = toNumberInputValue(
         savedState.customAllowance
      );
   }

   if (Array.isArray(savedState.players)) {
      playerRows.forEach((row, index) => {
         const playerState = savedState.players[index];

         if (!playerState) {
            return;
         }

         if (typeof playerState.name === 'string') {
            row.querySelector('[data-game-name]').value = playerState.name;
         }

         if (typeof playerState.handicap === 'string') {
            row.querySelector('[data-game-handicap]').value =
               playerState.handicap;
         }
      });
   }

   const getFormat = () => GAME_FORMATS[formatSelect.value];

   const saveGameState = () => {
      updateHcpState({
         format: formatSelect.value,
         customAllowance: customAllowanceInput.value,
         players: playerRows.map((row) => ({
            name: row.querySelector('[data-game-name]').value,
            handicap: row.querySelector('[data-game-handicap]').value,
         })),
      });
   };

   const updateFields = () => {
      const format = getFormat();
      const showTeams = Boolean(format.teams);

      playersEl.classList.toggle(
         'handicap-calculator__players--teams',
         showTeams
      );
      teamHeadingEl.hidden = !showTeams;
      customAllowanceField.hidden = !format.customAllowance;

      playerRows.forEach((row, index) => {
         row.hidden = index >= format.players;
      });

      teamEls.forEach((teamEl) => {
         const teamPlayers = [...teamEl.querySelectorAll('[data-game-player]')];
         teamEl.hidden = teamPlayers.every((row) => row.hidden);
      });

      if (calculationSummaryEl) {
         calculationSummaryEl.textContent = `${format.label} - ${format.players} spelare`;
      }
   };

   const calculate = () => {
      const selectedFormat = getFormat();
      updateFields();

      const courseRating = parseHandicapValue(
         container.querySelector('[data-hcp-course-rating]').value
      );
      const slopeRating = parseHandicapValue(
         container.querySelector('[data-hcp-slope-rating]').value
      );
      const par = parseHandicapValue(
         container.querySelector('[data-hcp-par]').value
      );
      const handicapIndexes = playerRows
         .slice(0, selectedFormat.players)
         .map((row) =>
            parseHandicapValue(row.querySelector('[data-game-handicap]').value)
         );
      const playerNames = playerRows
         .slice(0, selectedFormat.players)
         .map((row, index) => {
            const fallback = `Spelare ${String.fromCharCode(65 + index)}`;
            const value = row.querySelector('[data-game-name]').value.trim();

            return value || fallback;
         });
      const customAllowance = selectedFormat.customAllowance
         ? parseHandicapValue(customAllowanceInput.value)
         : undefined;

      if (
         ![courseRating, slopeRating, par, ...handicapIndexes].every(
            Number.isFinite
         ) ||
         slopeRating <= 0 ||
         (selectedFormat.customAllowance &&
            (!Number.isFinite(customAllowance) ||
               customAllowance < 0 ||
               customAllowance > 100))
      ) {
         summaryEl.innerHTML = `
            <p>Fyll i Course Rating, Slope, Par och exakt handicap för ${selectedFormat.players} spelare${
               selectedFormat.customAllowance
                  ? ', samt egen handicaptilldelning mellan 0 och 100'
                  : ''
            }.</p>
         `;
         rowsEl.replaceChildren();
         tableEl.hidden = true;
         resultEl.hidden = false;
         if (calculationSummaryEl) {
            calculationSummaryEl.textContent = `${selectedFormat.label} - väntar på komplett handicapdata`;
         }
         initialAccordionHandled = true;
         return;
      }

      const format = selectedFormat.customAllowance
         ? {
              ...selectedFormat,
              allowances: [customAllowance / 100],
           }
         : selectedFormat;

      const result = calculateGameFormatFromHandicapIndexes({
         format,
         handicapIndexes,
         courseRating,
         slopeRating,
         par,
      });
      renderSummary({ format, result, summaryEl });
      renderRows({ format, playerNames, result, rowsEl, tableTitleEl });
      tableEl.hidden = false;
      resultEl.hidden = false;

      if (calculationSummaryEl) {
         calculationSummaryEl.textContent =
            format.type === 'team'
               ? `${format.label} - Lag-HCP ${formatStroke(result.rounded)}`
               : `${format.label} - ${format.players} spelare beräknade`;
      }

      if (!initialAccordionHandled) {
         showAccordionPanel(container, '#hcpCalculationPanel');
         initialAccordionHandled = true;
      }
   };

   container.addEventListener('input', ({ target }) => {
      if (
         !target.matches(
            '[data-game-format], [data-game-custom-allowance], [data-game-name], [data-game-handicap]'
         )
      ) {
         return;
      }

      saveGameState();
      calculate();
   });
   container.addEventListener('hcp:course-change', calculate);
   calculate();
};

document
   .querySelectorAll('[data-game-format-calculator]')
   .forEach(initGameFormatCalculator);
