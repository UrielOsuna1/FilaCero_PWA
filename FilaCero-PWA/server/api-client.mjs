// Adaptador de la PWA existente a los endpoints reales de FilaCero.Api (.NET).
// La base de datos se consulta ÚNICAMENTE desde .NET; este servidor no persiste pacientes.
// En Railway usar API_BASE_URL del servicio; si no se define, usar la API publicada de FilaCero.
// En desarrollo, el valor local del .env puede sustituir la dirección predeterminada.
import {statusOf} from './appointments.mjs';

export function apiBaseUrl(value = process.env.API_BASE_URL || (
  process.env.NODE_ENV === 'production'
    ? 'https://filacero-api-production.up.railway.app'
    : 'http://localhost:5138'
)) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw new Error('API_BASE_URL debe ser una dirección http(s) válida, sin credenciales.');
  return url.origin + url.pathname.replace(/\/$/, '');
}

export class ApiError extends Error {
  constructor(message, status = 502, fields = undefined) { super(message); this.status = status; this.fields = fields; }
}

export function normalizeUser(user) {
  if (!user) return null;
  return {id: user.id, fullName: user.nombreCompleto ?? user.nombre, email: user.correo, role: user.rol};
}

export function normalizeTriage(t) {
  if (!t) return null;
  return {
    level: t.nivel || 'Pendiente de revisión', color: t.color || 'neutro',
    title: t.titulo || 'Cuestionario recibido',
    message: t.mensaje || 'Tus respuestas se guardaron correctamente. El personal autorizado realizará cualquier valoración.',
    reviewed: Boolean(t.revisado),
    answers: {
      chestPain: Boolean(t.dolorPecho), breathingDifficulty: Boolean(t.dificultadRespiratoria),
      unconscious: Boolean(t.inconsciente), fever: Boolean(t.fiebre),
      severePain: Boolean(t.dolorIntenso), dizziness: Boolean(t.mareo),
      systolic: t.presionSistolica ?? null, diastolic: t.presionDiastolica ?? null,
      description: t.descripcion || ''
    }
  };
}

export const shortTime = value => String(value || '').slice(0, 5);
function appointmentStatus(date, time, status, now) {
  if (status === 'EnProceso') status = 'En proceso';
  if (status !== 'Agendada' && status !== 'En proceso') return status;
  return statusOf({date, time: shortTime(time), status}, now);
}

export function normalizeAppointment(c, user = null, now = new Date()) {
  return {
    id: c.id, folio: `FC-${String(c.id).slice(0, 8).toUpperCase()}`,
    userId: user?.id || null, patientName: user?.fullName || '', patientEmail: user?.email || '',
    branchId: c.sucursalId, branchName: c.sucursalNombre, date: c.fecha,
    time: shortTime(c.hora), status: appointmentStatus(c.fecha, c.hora, c.estadoRegistro, now),
    createdAt: c.creadaEn, triage: normalizeTriage(c.triaje)
  };
}
export function normalizeAdmin(c, now = new Date()) {
  return {
    id: c.id, folio: `FC-${String(c.id).slice(0, 8).toUpperCase()}`,
    patientName: c.paciente, patientEmail: c.correo,
    branchId: c.sucursalId, branchName: c.sucursal ?? c.sucursalNombre,
    date: c.fecha, time: shortTime(c.hora),
    status: appointmentStatus(c.fecha, c.hora, c.estado ?? c.estadoRegistro, now),
    hasTriage: Boolean(c.tieneTriaje || c.triaje), triage: normalizeTriage(c.triaje)
  };
}
export function toTriageRequest(body) {
  const fields = {}, request = {};
  const symptoms = {
    chestPain: 'dolorPecho', breathingDifficulty: 'dificultadRespiratoria',
    unconscious: 'inconsciente', fever: 'fiebre', severePain: 'dolorIntenso', dizziness: 'mareo'
  };
  for (const [field, key] of Object.entries(symptoms)) {
    const value = body[field];
    if (value !== undefined && typeof value !== 'boolean') fields[field] = 'Selecciona una respuesta válida.';
    request[key] = value === true;
  }
  for (const [field, key] of [['systolic','presionSistolica'], ['diastolic','presionDiastolica']]) {
    const value = typeof body[field] === 'string' ? body[field].trim() : body[field];
    if (value == null || value === '') continue;
    const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    if (!Number.isInteger(number) || number < 40 || number > 300)
      fields[field] = 'Escribe un número entero entre 40 y 300.';
    else request[key] = number;
  }
  if (body.description != null) {
    if (typeof body.description !== 'string' || body.description.length > 400)
      fields.description = 'Escribe una descripción de hasta 400 caracteres.';
    else if (body.description.trim()) request.descripcion = body.description.trim();
  }
  const message = Object.values(fields)[0];
  if (message) throw new ApiError(message, 422, fields);
  return request;
}
export function mapsSearch(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`clínicas médicas cerca de ${lat},${lng}`)}`;
}

const CLINIC_TYPES = ['medical_clinic', 'doctor'];
export async function searchNearbyClinics(lat, lng, {apiKey, request = fetch}) {
  const mapsUrl = mapsSearch(lat, lng);
  if (!apiKey) return {enabled: false, places: [], mapsUrl};

  const radiusMeters = 5000;
  let data;
  try {
    const response = await request('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.types,places.attributions'
      },
      body: JSON.stringify({
        includedTypes: CLINIC_TYPES,
        excludedTypes: ['veterinary_care'],
        rankPreference: 'DISTANCE',
        maxResultCount: 15,
        languageCode: 'es',
        regionCode: 'MX',
        locationRestriction: {circle: {center: {latitude: lat, longitude: lng}, radius: radiusMeters}}
      })
    });
    if (!response.ok) throw new Error('Google Places devolvió un error.');
    data = await response.json();
  } catch {
    throw new ApiError('Google Maps no pudo completar la búsqueda. Intenta de nuevo en unos minutos.', 502);
  }
  const places = (data.places ?? [])
    .filter(place => place.types?.some(type => CLINIC_TYPES.includes(type)) && !place.types.includes('veterinary_care'))
    .map(place => ({
      id: place.id, name: place.displayName?.text || 'Clínica médica',
      address: place.formattedAddress || '', mapsUrl: place.googleMapsUri || mapsUrl,
      attributions: place.attributions ?? []
    }));
  return {enabled: true, places, mapsUrl, radiusMeters};
}

export function createApiClient(baseUrl = apiBaseUrl()) {
  return async function request(endpoint, {method = 'GET', body, token} = {}) {
    let response;
    try {
      response = await fetch(`${baseUrl}${endpoint}`, {
        method, signal: AbortSignal.timeout(12000),
        headers: {Accept: 'application/json', ...(body !== undefined ? {'Content-Type': 'application/json'} : {}),
          ...(token ? {Authorization: `Bearer ${token}`} : {})},
        ...(body !== undefined ? {body: JSON.stringify(body)} : {})
      });
    } catch (err) {
      throw new ApiError(err.name === 'TimeoutError'
        ? 'La API tardó demasiado en responder.'
        : 'No fue posible conectar con FilaCero.Api. Verifica que esté ejecutándose y que API_BASE_URL sea correcta.', 502);
    }
    let value = null;
    try { value = await response.json(); } catch { /* HTTP vacío o respuesta no JSON */ }
    if (!response.ok) {
      const message = value?.mensaje || value?.title || value?.error || `La API respondió HTTP ${response.status}.`;
      // No devolver detalles de errores 5xx internos de la API al navegador.
      throw new ApiError(response.status >= 500 ? 'La API no pudo completar la operación. Revisa su consola.' : message,
        response.status, value?.errors);
    }
    return value;
  };
}
