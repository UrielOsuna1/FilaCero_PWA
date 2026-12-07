import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchNearbyClinics} from '../server/api-client.mjs';

test('Google Places busca clínicas y consultorios por distancia y excluye veterinarias', async () => {
  const result = await searchNearbyClinics(27.48, -109.94, {
    apiKey: 'clave-de-prueba',
    request: async (url, options) => {
      assert.equal(url, 'https://places.googleapis.com/v1/places:searchNearby');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers['X-Goog-Api-Key'], 'clave-de-prueba');
      const body = JSON.parse(options.body);
      assert.deepEqual(body.includedTypes, ['medical_clinic', 'doctor']);
      assert.deepEqual(body.excludedTypes, ['veterinary_care']);
      assert.equal(body.rankPreference, 'DISTANCE');
      assert.deepEqual(body.locationRestriction.circle, {
        center: {latitude: 27.48, longitude: -109.94}, radius: 5000
      });
      return Response.json({places: [
        {id: 'clinic', types: ['medical_clinic'], displayName: {text: 'Clínica de prueba'}, formattedAddress: 'Dirección de prueba'},
        {id: 'office', types: ['doctor']},
        {id: 'vet', types: ['medical_clinic', 'veterinary_care']},
        {id: 'unrelated', types: ['establishment']}
      ]});
    }
  });
  assert.equal(result.enabled, true);
  assert.deepEqual(result.places.map(place => place.id), ['clinic', 'office']);
  assert.equal(result.places[0].address, 'Dirección de prueba');
  assert.match(result.places[0].mapsUrl, /google\.com\/maps/);
});
