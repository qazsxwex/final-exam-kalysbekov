/*
 * logic.js — JaryqOff business rules.
 * Pure functions only: no DOM, no database, no network.
 */

// Osh city territorial areas / main residential districts (dropdown data)
const OSH_DISTRICTS = [
  'Center (Borbor)',
  'Amir-Timur',
  'Ak-Buura',
  'Kerme-Too',
  'Sulaiman-Too',
  'Cheryomushki',
  'Turan',
  'Anar',
  'Kyzyl-Kyshtak',
  'Furkat',
  'Shait-Tepe',
  'Zapadny (West)',
  'Yugo-Vostok (South-East)'
];

const OUTAGE_TYPES = ['Electricity', 'Water', 'Heating'];

// "More than 4 hours" = Urgent (4 itself is Normal)
const URGENT_HOURS_LIMIT = 4;

/**
 * Converts a form/database value into a number.
 * Empty string, null, undefined and non-numeric text -> NaN.
 */
function parseHours(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return NaN;
  const text = value.trim().replace(',', '.');
  if (text === '') return NaN;
  return Number(text);
}

/**
 * Validates one outage report.
 * Returns { valid, errors, value } — value is the cleaned record (or null).
 */
function validateOutage(input, districts = OSH_DISTRICTS, types = OUTAGE_TYPES) {
  const data = input || {};
  const errors = [];

  const district = typeof data.district === 'string' ? data.district.trim() : '';
  if (!district) {
    errors.push('District is required.');
  } else if (!districts.includes(district)) {
    errors.push('Unknown district: "' + district + '".');
  }

  const type = typeof data.type === 'string' ? data.type.trim() : '';
  if (!type) {
    errors.push('Outage type is required.');
  } else if (!types.includes(type)) {
    errors.push('Type must be Electricity, Water or Heating.');
  }

  const hours = parseHours(data.hours);
  if (!Number.isFinite(hours)) {
    errors.push('Hours must be a number.');
  } else if (hours < 0) {
    errors.push('Hours cannot be below 0.');
  }

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    value: valid ? { district, type, hours } : null
  };
}

/**
 * Status rule:
 *  - Heating cut of any length -> Urgent
 *  - more than 4 hours         -> Urgent
 *  - otherwise                 -> Normal
 */
function getStatus(type, hours) {
  if (type === 'Heating') return 'Urgent';
  const h = parseHours(hours);
  if (Number.isFinite(h) && h > URGENT_HOURS_LIMIT) return 'Urgent';
  return 'Normal';
}

function isUrgent(outage) {
  return getStatus(outage.type, outage.hours) === 'Urgent';
}

function roundHours(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Total hours lost per district, worst (most hours) first.
 * Returns [{ district, totalHours, reports, urgent }]
 * Broken records (bad hours) are skipped.
 */
function totalHoursByDistrict(outages) {
  const map = {};
  (outages || []).forEach(function (o) {
    const h = parseHours(o.hours);
    if (!o.district || !Number.isFinite(h) || h < 0) return;
    if (!map[o.district]) {
      map[o.district] = { district: o.district, totalHours: 0, reports: 0, urgent: 0 };
    }
    map[o.district].totalHours += h;
    map[o.district].reports += 1;
    if (getStatus(o.type, h) === 'Urgent') map[o.district].urgent += 1;
  });

  return Object.values(map)
    .map(function (d) { return Object.assign({}, d, { totalHours: roundHours(d.totalHours) }); })
    .sort(function (a, b) {
      return b.totalHours - a.totalHours || b.reports - a.reports || a.district.localeCompare(b.district);
    });
}

/**
 * Special rule: top N (default 3) worst districts by total hours.
 * Districts with 0 total hours are not "worst", so they are excluded.
 */
function getTopWorstDistricts(outages, limit = 3) {
  return totalHoursByDistrict(outages)
    .filter(function (d) { return d.totalHours > 0; })
    .slice(0, limit);
}

/** Copy of the list sorted newest first by created_at. */
function sortNewestFirst(outages) {
  return (outages || []).slice().sort(function (a, b) {
    return new Date(b.created_at) - new Date(a.created_at);
  });
}

// Allows running tests in Node (ignored in the browser)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    OSH_DISTRICTS, OUTAGE_TYPES, URGENT_HOURS_LIMIT,
    parseHours, validateOutage, getStatus, isUrgent,
    totalHoursByDistrict, getTopWorstDistricts, sortNewestFirst
  };
}
