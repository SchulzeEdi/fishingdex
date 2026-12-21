export type { CatchMeasurement, ImplausibleReason, PlausibilityResult } from './model/validate';
export { isPlausibleCatch } from './model/validate';
export {
  validateCatchForm,
  type CatchFormErrors,
  type CatchFormInput,
  type CatchFormResult,
  type FieldError,
} from './model/catch-form';
export { pickCatchPhoto, type PhotoResult, type PhotoSource } from './lib/catch-photo';
export { registerCatch, uploadCatchPhoto } from './api/register.api';
export { deleteMyCatch, editCatch } from './api/edit.api';
export { decimalText, resolvePhotoEdit, type PhotoEdit } from './model/catch-edit';
export { saveErrorAlert, type SaveErrorAlert } from './model/save-error';
// T-28: ponto (localização) e equipamento opcionais no registro e na edição.
export {
  GEAR_MAX_LENGTH,
  extrasPatch,
  gearInputFrom,
  newCatchExtras,
  validateGear,
  type CatchExtras,
  type Gear,
  type GearErrors,
  type GearField,
  type GearInput,
} from './model/catch-extras';
export {
  EMPTY_LOCATION,
  initialLocation,
  locationToSave,
  type GeoPoint,
  type LocationField,
} from './model/catch-location';
export { CatchLocationField } from './ui/catch-location-field';
export { GearFields } from './ui/gear-fields';
export { PlaceField } from './ui/place-field';
export { SpeciesPicker } from './ui/species-picker';
