'use strict';

const validUid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const validName = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(value);
const emailKey = email => email.replace('@', '_at_').replaceAll('.', ',').replace(/[^a-z0-9_,-]/g, '_');

class SessionDenied extends Error {
  constructor(code) {
    super('Sesi V156 tidak memenuhi syarat.');
    this.code = code;
  }
}

async function verifySession({ auth, config }, token, audience, now = Date.now()) {
  if (audience !== 'player' && audience !== 'admin') throw new TypeError('Unknown session audience');
  if (typeof token !== 'string' || token.length === 0 || token.length > 8192 || /\s/.test(token)) {
    throw new SessionDenied('invalid-token');
  }

  const claim = await auth.verifyIdToken(token, true);
  if (!validUid(claim.uid) || claim.email_verified !== true || typeof claim.email !== 'string') {
    throw new SessionDenied('unverified-email');
  }
  const current = await auth.getUser(claim.uid);
  if (current.uid !== claim.uid || current.disabled || current.emailVerified !== true ||
      current.email !== claim.email) {
    throw new SessionDenied('account-changed');
  }
  const email = current.email.toLowerCase();

  if (audience === 'admin') {
    const configured = await config.read('admin/email');
    if (typeof configured !== 'string' || configured.toLowerCase() !== email) {
      throw new SessionDenied('admin-required');
    }
    const age = Math.floor(now / 1000) - claim.auth_time;
    if (!Number.isInteger(claim.auth_time) || !Number.isInteger(age) || age < 0 || age > 300) {
      throw new SessionDenied('reauth-required');
    }
    return { uid: current.uid, role: 'admin' };
  }

  const index = await config.read('emailIndex/' + emailKey(email));
  if (index?.uid !== current.uid || !validName(index.username)) throw new SessionDenied('profile-required');
  const name = index.username;
  const [player, host, block] = await Promise.all([
    config.read('users/' + name), config.read('hosts/' + name), config.read('blokir/' + name),
  ]);
  const records = [player, host].filter(record => record !== null && record !== undefined);
  if (!records.length || records.some(record => record.authUid !== current.uid ||
      typeof record.email !== 'string' || record.email.toLowerCase() !== email)) {
    throw new SessionDenied('profile-required');
  }
  if (records.some(record => record.nonaktif) || (Number.isFinite(block?.sampai) && block.sampai > now)) {
    throw new SessionDenied('blocked');
  }
  return { uid: current.uid, username: name, role: 'player' };
}

module.exports = { verifySession, SessionDenied };
