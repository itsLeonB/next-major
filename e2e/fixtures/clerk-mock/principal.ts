export const cookieName = 'nextmajor_proof';
const principals = new Map([
  ['d56103e14bf84a55bbf930e23800ad00', { userId: 'user_proofA', sessionId: 'sess_proofA' }],
  ['bcc3782d9fbc457194a2ca33239e6cab', { userId: 'user_proofB', sessionId: 'sess_proofB' }],
  ['62b8a6dc997a493b9c65de292b7dc180', { userId: 'user_proofA', sessionId: 'sess_proofA2' }],
]);
export function principal(handle: string | undefined) {
  return principals.get(handle ?? '') ?? { userId: null, sessionId: null };
}
