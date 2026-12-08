const { validate } = require('../validation/schemas');
const { requireRoles } = require('../middleware/auth');
const { notFound } = require('../lib/errors');

function createCatalogAbl(dao, audit) {
  async function getItem(id) {
    validate('id', { id });
    const item = await dao.getItem(id);
    if (!item) throw notFound();
    return item;
  }

  async function getLoan(user, id) {
    requireRoles(user);
    validate('id', { id });
    const loan = await dao.getLoan(id);
    if (!loan || (user.role !== 'admin' && loan.ownerId !== user.id)) throw notFound();
    return loan;
  }

  return {
    listItems: () => dao.listItems(),
    getItem,
    createItem(user, input) {
      requireRoles(user, ['admin']);
      validate('createItem', input);
      return dao.createItem(input);
    },
    updateItem(user, id, input) {
      requireRoles(user, ['admin']);
      validate('id', { id });
      validate('updateItem', input);
      return dao.updateItem(id, input);
    },
    async listItemLoans(user, id) {
      requireRoles(user, ['admin']);
      await getItem(id);
      return dao.listItemLoans(id);
    },
    createLoan(user, input) {
      requireRoles(user, ['editor']);
      validate('createLoan', input);
      return dao.createLoan(input.itemId, user.id);
    },
    listOwnLoans(user) {
      requireRoles(user);
      return dao.listOwnLoans(user.id);
    },
    getLoan,
    async returnLoan(user, id, input) {
      requireRoles(user, ['editor']);
      validate('empty', input);
      await getLoan(user, id);
      return dao.returnLoan(id, user.id);
    },
    async listAudit(user, id) {
      await getLoan(user, id);
      return audit.list(id);
    },
  };
}
module.exports = { createCatalogAbl };
