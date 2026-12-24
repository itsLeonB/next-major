export const cookieName = 'nextmajor_mock';
export const students = [
  { email: 'a@example.test', handle: 'd56103e14bf84a55bbf930e23800ad00', userId: 'user_mockA' },
  { email: 'b@example.test', handle: 'bcc3782d9fbc457194a2ca33239e6cab', userId: 'user_mockB' },
] as const;

export function principal(cookie: string | undefined) {
  const student = students.find(({ handle }) => cookie?.startsWith(handle));
  const nonce = student && cookie?.slice(student.handle.length);
  return student && nonce && /^[a-f0-9-]{36}$/.test(nonce)
    ? { userId: student.userId, sessionId: 'sess_' + nonce }
    : { userId: null, sessionId: null };
}
