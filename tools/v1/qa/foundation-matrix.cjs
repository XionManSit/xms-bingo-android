'use strict';

const BASELINE = 'ecb429a875d8c2681a18ee58855688d08f0fb346';
const rows = [
  {
    id: 'P0-LOCAL-PREP-01', integratedSha: '5ffa141e7106aff60497a02dd58fd26952e6d592',
    dependsOn: [], owns: ['synthetic-privacy-fixtures'],
    suite: 'tools/v1/local-prep/local-prep.test.cjs', expected: 7,
  },
  {
    id: 'P0-LOCAL-QA-02', integratedSha: 'fca3149dbb8968f7f92694d61d36126e13bb855a',
    dependsOn: ['P0-LOCAL-PREP-01'], owns: ['synthetic-migration-recovery-model'],
    suite: 'tools/v1/local-prep/local-qa-02.test.cjs', expected: 16,
  },
  {
    id: 'M01-A', integratedSha: 'bea8e8d08a8b92322031d576dcf3f2ef018f1313',
    dependsOn: ['P0-LOCAL-PREP-01'], owns: ['profile-dto', 'uid-quarantine'],
    suite: 'tools/v1/domain/profile/profile-domain.test.cjs', expected: 19,
  },
  {
    id: 'M05-A', integratedSha: 'add3bb23cfe6ba128e72698c6358a54a50740ab9',
    dependsOn: [], owns: ['ledger-transitions', 'ledger-idempotency'],
    suite: 'tools/v1/domain/ledger/ledger-domain.test.cjs', expected: 16,
  },
  {
    id: 'M11-A', integratedSha: '76964fa781e9e17a9d4d110b84e10ade6bba0f46',
    dependsOn: ['M01-A', 'M05-A'], owns: ['session-policy', 'role-authorization', 'audit-port-policy'],
    suite: 'tools/v1/domain/security/security-domain.test.cjs', expected: 13,
  },
  {
    id: 'M07-A', integratedSha: '2d2f1631a1586b74c0960582230b4e1693f43807',
    dependsOn: ['M01-A', 'M11-A'], owns: ['gateway-read-orchestration'],
    suite: 'tools/v1/domain/gateway/gateway-domain.test.cjs', expected: 12,
  },
  {
    id: 'M08-A', integratedSha: BASELINE,
    dependsOn: [], owns: ['local-quota-cost-rate', 'public-projection-cache'],
    suite: 'tools/v1/domain/budget/budget-domain.test.cjs', expected: 15,
  },
];

const FOUNDATION = Object.freeze(rows.map(row => Object.freeze({
  ...row, dependsOn: Object.freeze(row.dependsOn), owns: Object.freeze(row.owns),
})));

module.exports = { BASELINE, FOUNDATION };
