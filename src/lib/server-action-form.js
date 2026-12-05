import { ValidationError } from '@/lib/data-errors';

export function assertKnownFormFields(
  formData,
  allowedFields,
  dynamicPrefixes = [],
  label = 'form',
) {
  if (!formData || typeof formData.entries !== 'function') {
    throw new ValidationError(`${label} must be form data`, { field: 'formData' });
  }

  const allowed = new Set(allowedFields);
  const unknownFields = [];

  for (const [field, value] of formData.entries()) {
    if (typeof value !== 'string') {
      throw new ValidationError(`${label} field ${field} must be text`, { field });
    }

    const knownDynamic =
      dynamicPrefixes.some(
        (prefix) => field.startsWith(prefix) && field.length > prefix.length,
      );

    if (!allowed.has(field) && !knownDynamic) {
      unknownFields.push(field);
    }
  }

  if (unknownFields.length > 0) {
    throw new ValidationError(
      `${label} contains unknown fields: ${unknownFields.join(', ')}`,
      { details: { unknownFields } },
    );
  }

  return formData;
}
