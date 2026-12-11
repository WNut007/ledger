import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';

export default class JournalFormComponent extends Component {
    @service store;

    @tracked debitAccount = null;
    @tracked creditAccount = null;

    constructor() {
        super(...arguments);
        this.loadExistingAccounts();
    }

    async loadExistingAccounts() {
        const resource = this.args.resource;
        if (resource?.debit_account_uuid) {
            try {
                this.debitAccount = await this.store.findRecord('ledger-account', resource.debit_account_uuid);
            } catch (_) {
                // Account may not be loaded yet
            }
        }
        if (resource?.credit_account_uuid) {
            try {
                this.creditAccount = await this.store.findRecord('ledger-account', resource.credit_account_uuid);
            } catch (_) {
                // Account may not be loaded yet
            }
        }
    }

    /**
     * Only the account ids go on the journal entry. The model's debit_account_name / _code (and credit_) are read-only
     * getters over the saved account; assigning them threw on pick. The form shows the picked account's code itself.
     */
    @action setDebitAccount(account) {
        this.debitAccount = account;
        this.args.resource.debit_account_uuid = account?.id ?? null;
    }

    @action setCreditAccount(account) {
        this.creditAccount = account;
        this.args.resource.credit_account_uuid = account?.id ?? null;
    }
}
