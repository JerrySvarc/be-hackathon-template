const { validate } = require('../validation/schemas');
const { requireRoles } = require('../middleware/auth');
const { notFound } = require('../lib/errors');
function createCatalogAbl(dao, audit) {
  async function visibleLoan(user, id) {
    requireRoles(user);
    validate('id', { id });
    const loan = await dao.getLoan(id);
    if (!loan || (user.role !== 'admin' && loan.ownerId !== user.id)) throw notFound();
    return loan;
  }
  return {
    listItems: () => dao.listItems(),
    async getItem(id) {
      validate('id', { id });
      const item = await dao.getItem(id);
      if (!item) throw notFound();
      return item;
    },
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
    createLoan(user, input) {
      requireRoles(user, ['editor']);
      validate('createLoan', input);
      return dao.createLoan(input.itemId, user.id);
    },
    listOwnLoans(user) { requireRoles(user); return dao.listOwnLoans(user.id); },
    getLoan: visibleLoan,
    async returnLoan(user, id) {
      requireRoles(user, ['editor']);
      await visibleLoan(user, id);
      return dao.returnLoan(id, user.id);
    },
    async listItemLoans(user, id) {
      requireRoles(user, ['admin']);
      validate('id', { id });
      if (!await dao.getItem(id)) throw notFound();
      return dao.listItemLoans(id);
    },
    async listAudit(user, id) {
      await visibleLoan(user, id);
      return audit.list(id);
    },
  };
}
module.exports = { createCatalogAbl };
