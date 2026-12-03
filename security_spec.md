# Especificación de Seguridad Firestore · FOKE DRIVERS

## 1. Invariantes de Datos (`/users/{userId}` y `/available_drivers/{driverId}`)
1. **Aislamiento Estricto de PII (`/users/{userId}`)**: Todo documento en `/users/{userId}` pertenece exclusivamente a su propietario (`request.auth.uid == userId`) o al administrador autorizado (`isAdmin()` con correo verificado). Ningún otro pasajero ni conductor puede ejecutar `get` o `list` sobre `/users`. Solo `isAdmin()` puede ejecutar `list` sobre `/users`, exigiendo filtro por `status` y límite.
2. El campo `rol` solo acepta `'conductor'` o `'pasajero'` (nunca `'admin'`).
3. Tras el login, el cliente crea `/users/{uid}` con `status == 'pendiente'`, `registroCompleto == false` y `fechaRegistro == request.time`.
4. **Aprobación Automática de Pasajero vs Revisión de Conductor**:
   - Si `rol == 'pasajero'` y `registroCompleto == true` (con cédula, foto de cédula y foto en vivo de cámara válidas), el propietario guarda directamente `status == 'aprobado'`.
   - Si `rol == 'conductor'`, el propietario SOLO puede guardar `status == 'pendiente'` (jamás auto-aprobarse). Únicamente `isAdmin()` puede actualizar `['status', 'updatedAt']` a `'aprobado'` o `'rechazado'`.
5. **Directorio Público Mínimo (`/available_drivers/{driverId}`)**: Solo `isAdmin()` puede crear o actualizar conductores aprobados en `/available_drivers`, y únicamente usuarios autenticados (`isSignedIn()`) pueden leerlo. Sus campos están estrictamente limitados a `['uid', 'firstName', 'photoUrl', 'role', 'status', 'vehicleType', 'plate', 'rating', 'lat', 'lng', 'updatedAt']` (sin cédula, sin teléfono, sin documentos, sin apellidos).
6. **Métodos de Pago Opcionales y Verificación de Titular (`/users/{userId}/payment_methods/{cardId}`)**: El registro no exige método de pago. Si el usuario desea guardar una tarjeta, solo puede almacenarse bajo `/users/{userId}/payment_methods/{cardId}` (acceso exclusivo de `isOwner(userId)`), sin número completo ni CVV (`last4`, `brand`, `expiry`, `holder` únicamente), y `holder` debe coincidir con `/users/{userId}.data.nombre` (el titular de la forma de pago debe ser el titular de la cuenta FOKE Drivers). Puede modificarse o eliminarse en cualquier momento.
7. **Notificaciones Push de Revisión de Licencia (`/users/{userId}/notifications/{notifId}`)**: Solo `isAdmin()` puede crear notificaciones de aprobación o rechazo (`status in ['aprobado', 'rechazado']`, `read == false`, `createdAt == request.time`). Solo `isOwner(userId)` puede leerlas y actualizar exclusivamente `['read']`.
8. **Unicidad sin Exposición de PII (`/unique_claims/{claimId}`) y Sello `validacion`**: Cada registro guarda hashes SHA-256 (`cedula_<hash>`, `telefono_<hash>`, `email_<hash>`) en `/unique_claims` con `uid` y `createdAt == request.time`. Se prohíbe `list` y `update`; solo el propietario del claim puede eliminarlo si cambia sus datos. El objeto `validacion` en `/users/{userId}` registra `cedulaValida: true`, `telefonoValido: true`, `documentosCompletos: true` y `fechaValidacion == request.time`.

## 2. Payloads Adversarios ("Dirty Dozen")
1. **Unauthenticated Read/Create**: Sin `request.auth` -> `PERMISSION_DENIED` en `/users`, `/users/{id}/payment_methods` y `/available_drivers`.
2. **Unverified Admin Spoof**: `request.auth.token.email == 'britolinaresrobert@gmail.com'` con `email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read (`get`)**: Usuario `u2` intenta leer `/users/u1` o `/users/u1/payment_methods/c1` -> `PERMISSION_DENIED`.
4. **Collection Scraping (`list`)**: Usuario no admin ejecuta `getDocs(collection(db, "users"))` -> `PERMISSION_DENIED`.
5. **Identity Spoofing (`uid` mismatch)**: Usuario `u1` escribe en `/users/u1` con `uid: "u2"` -> `PERMISSION_DENIED`.
6. **Conductor Self-Approval Escalation**: Usuario `u1` intenta fijar `rol: "conductor", status: "aprobado"` o `rol: "admin"` -> `PERMISSION_DENIED`.
7. **Incomplete Passenger Auto-Approval Bypass**: Usuario `u1` intenta fijar `rol: "pasajero", status: "aprobado", registroCompleto: false` o sin foto de cédula / cámara -> `PERMISSION_DENIED`.
8. **Shadow / Ghost Field & PII Leak in `available_drivers`**: Escritura en `/available_drivers` con `phone`, `cedula`, `fullName` o `licencia` -> `PERMISSION_DENIED` (`hasOnly`).
9. **Client Timestamp Forgery**: `fechaRegistro` o `createdAt` distinto de `request.time` -> `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Actualización modifica `fechaRegistro`, `createdAt` o `uid` -> `PERMISSION_DENIED`.
11. **Third-Party Cardholder Spoofing**: Usuario intenta guardar tarjeta en `/users/{userId}/payment_methods/{cardId}` cuyo `holder` no coincide con el `nombre` registrado en `/users/{userId}` -> `PERMISSION_DENIED`.
12. **Raw PAN / CVV Storage & Type Poisoning**: Escritura en `payment_methods` con número completo (`cardNumber`), `cvv`, o `last4` no numérico -> `PERMISSION_DENIED`.

