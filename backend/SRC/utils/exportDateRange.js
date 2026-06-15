function normalizeDateInput(value) {
  const trimmed = String(value || '').trim();

  if (!trimmed) {
    return '';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const parsed = new Date(`${trimmed}T00:00:00Z`);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return trimmed;
}

function parseExportDateRange(query = {}) {
  const fromDate = normalizeDateInput(query.fromDate);
  const toDate = normalizeDateInput(query.toDate);

  if (fromDate === null || toDate === null) {
    return { error: 'Please provide valid export dates.' };
  }

  if (fromDate && toDate && fromDate > toDate) {
    return { error: 'From Date cannot be greater than To Date.' };
  }

  return { fromDate, toDate };
}

function appendDateRangeFilter({ conditions, values, column, fromDate, toDate, startIndex }) {
  let index = startIndex;

  if (fromDate) {
    values.push(fromDate);
    conditions.push(`${column} >= $${index++}::date`);
  }

  if (toDate) {
    values.push(toDate);
    conditions.push(`${column} < ($${index++}::date + INTERVAL '1 day')`);
  }

  return index;
}

function buildDateRangeSuffix({ fromDate, toDate }) {
  if (fromDate && toDate) {
    return `${fromDate}_to_${toDate}`;
  }

  if (fromDate) {
    return `from_${fromDate}`;
  }

  if (toDate) {
    return `upto_${toDate}`;
  }

  return '';
}

function buildExportFilename(baseName, dateRange, extension) {
  const suffix = buildDateRangeSuffix(dateRange);
  return `${baseName}${suffix ? `-${suffix}` : ''}.${extension}`;
}

module.exports = {
  appendDateRangeFilter,
  buildExportFilename,
  parseExportDateRange
};
