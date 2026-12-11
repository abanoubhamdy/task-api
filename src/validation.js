'use strict';

const STATUSES = ['todo', 'doing', 'done'];
const MAX_TITLE_LENGTH = 200;
const MAX_NOTES_LENGTH = 2000;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Checks one field and writes either an error or the cleaned value.
 * `required` controls whether the field may be left out.
 */
function checkField(field, raw, errors, values, required) {
  switch (field) {
    case 'title': {
      if (raw === undefined && !required) return;
      if (typeof raw !== 'string' || raw.trim() === '') {
        errors.title = 'title is required and must be a non-empty string';
      } else if (raw.trim().length > MAX_TITLE_LENGTH) {
        errors.title = `title must be ${MAX_TITLE_LENGTH} characters or fewer`;
      } else {
        values.title = raw.trim();
      }
      return;
    }
    case 'notes': {
      if (raw === undefined && !required) return;
      if (raw === null) {
        values.notes = '';
      } else if (typeof raw !== 'string') {
        errors.notes = 'notes must be a string';
      } else if (raw.length > MAX_NOTES_LENGTH) {
        errors.notes = `notes must be ${MAX_NOTES_LENGTH} characters or fewer`;
      } else {
        values.notes = raw;
      }
      return;
    }
    case 'status': {
      if (raw === undefined && !required) return;
      if (!STATUSES.includes(raw)) {
        errors.status = `status must be one of: ${STATUSES.join(', ')}`;
      } else {
        values.status = raw;
      }
      return;
    }
    case 'due_date': {
      if (raw === undefined && !required) return;
      if (raw === null) {
        values.due_date = null;
      } else if (!isIsoDate(raw)) {
        errors.due_date = 'due_date must be a real date in YYYY-MM-DD format, or null';
      } else {
        values.due_date = raw;
      }
      return;
    }
    default:
      errors[field] = 'unknown field';
  }
}

function validateCreate(body) {
  const errors = {};
  const values = {};

  if (!isPlainObject(body)) {
    return { errors: { body: 'request body must be a JSON object' }, values };
  }

  checkField('title', body.title, errors, values, true);
  checkField('notes', body.notes, errors, values, false);
  checkField('status', body.status, errors, values, false);
  checkField('due_date', body.due_date, errors, values, false);

  return { errors, values };
}

function validateUpdate(body) {
  const errors = {};
  const values = {};

  if (!isPlainObject(body)) {
    return { errors: { body: 'request body must be a JSON object' }, values };
  }

  const fields = ['title', 'notes', 'status', 'due_date'];
  const present = fields.filter((field) => body[field] !== undefined);

  if (present.length === 0) {
    return {
      errors: { body: `send at least one of: ${fields.join(', ')}` },
      values,
    };
  }

  present.forEach((field) => checkField(field, body[field], errors, values, false));
  return { errors, values };
}

function validateId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

module.exports = {
  STATUSES,
  validateCreate,
  validateUpdate,
  validateId,
  isIsoDate,
};
