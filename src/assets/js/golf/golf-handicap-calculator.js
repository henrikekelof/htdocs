import { COURSE_PRESETS } from '../utils/golf-course-presets.js';
import { readHcpState, updateHcpState } from '../utils/golf-hcp-url-state.js';

const formatNumber = (value, decimals = 1) =>
   new Intl.NumberFormat('sv-SE', {
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
   }).format(value);

const formatInputNumber = (input, decimals = 1) => {
   return input.value ? formatNumber(Number(input.value), decimals) : '–';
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

const initCourseSelector = (container) => {
   const courseSelect = container.querySelector('[data-hcp-course]');
   const teeSelect = container.querySelector('[data-hcp-tee]');
   const courseRatingInput = container.querySelector(
      '[data-hcp-course-rating]'
   );
   const slopeRatingInput = container.querySelector('[data-hcp-slope-rating]');
   const parInput = container.querySelector('[data-hcp-par]');
   const sourceLink = container.querySelector('[data-hcp-source]');
   const summaryEl = container.querySelector(
      '[data-accordion-summary="course"]'
   );
   const savedState = readHcpState();
   const courseInputs = [courseRatingInput, slopeRatingInput, parInput];
   let manualValues = [
      savedState.courseRating,
      savedState.slopeRating,
      savedState.par,
   ].map((value, index) =>
      toNumberInputValue(value ?? courseInputs[index].value)
   );

   const getCourse = () =>
      COURSE_PRESETS.find(({ id }) => id === courseSelect.value);
   const getTee = (course) =>
      teeSelect.value === ''
         ? undefined
         : course?.tees[Number(teeSelect.value)];

   const updateSummary = () => {
      if (!summaryEl) {
         return;
      }

      const course = getCourse();
      const tee = getTee(course);

      if (course && tee) {
         summaryEl.textContent = `${course.name} - ${tee.gender} ${tee.tee}`;
         return;
      }

      if (course) {
         summaryEl.textContent = `${course.name} - välj tee`;
         return;
      }

      summaryEl.textContent = `Manuellt: CR ${formatInputNumber(
         courseRatingInput
      )}, Slope ${slopeRatingInput.value || '-'}, Par ${parInput.value || '-'}`;
   };

   setOptions(courseSelect, [
      { label: 'Manuell inmatning', value: '' },
      ...COURSE_PRESETS.map((course) => ({
         label: `${course.name}, ${course.location}`,
         value: course.id,
      })),
   ]);

   const saveCourseState = () => {
      updateHcpState({
         courseId: courseSelect.value,
         teeIndex: teeSelect.value,
         courseRating: courseRatingInput.value,
         slopeRating: slopeRatingInput.value,
         par: parInput.value,
      });
   };

   const updateTees = () => {
      const course = getCourse();

      if (!course) {
         setOptions(teeSelect, [{ label: 'Välj bana först', value: '' }]);
         teeSelect.disabled = true;
         sourceLink.hidden = true;
         return;
      }

      setOptions(teeSelect, [
         { label: 'Välj tee', value: '' },
         ...course.tees.map((tee, index) => ({
            label: `${tee.gender} ${tee.tee} - CR ${formatNumber(
               tee.courseRating
            )}, Slope ${tee.slopeRating}, Par ${tee.par}`,
            value: `${index}`,
         })),
      ]);
      teeSelect.disabled = false;
      sourceLink.href = course.sourceUrl;
      sourceLink.textContent = `Källa kontrollerad ${course.sourceChecked}`;
      sourceLink.hidden = false;
   };

   const applyCourseValues = () => {
      const course = getCourse();
      const tee = getTee(course);
      const values = course
         ? [tee?.courseRating, tee?.slopeRating, tee?.par]
         : manualValues;

      courseInputs.forEach((input, index) => {
         input.readOnly = Boolean(course);
         input.value = toNumberInputValue(values[index] ?? '');
      });
      updateSummary();
   };

   const saveAndRecalculate = () => {
      saveCourseState();
      container.dispatchEvent(new Event('hcp:course-change'));
   };

   courseSelect.addEventListener('change', () => {
      updateTees();
      applyCourseValues();
      saveAndRecalculate();
   });
   teeSelect.addEventListener('change', () => {
      applyCourseValues();
      saveAndRecalculate();
   });
   courseInputs.forEach((input) => {
      input.addEventListener('input', () => {
         manualValues = courseInputs.map(({ value }) => value);
         updateSummary();
         saveAndRecalculate();
      });
   });

   setSelectValue(courseSelect, savedState.courseId);
   updateTees();
   setSelectValue(teeSelect, savedState.teeIndex);
   applyCourseValues();
   container.dispatchEvent(new Event('hcp:course-change'));
};

document.querySelectorAll('[data-handicap-calculator]').forEach((container) => {
   initCourseSelector(container);
});
