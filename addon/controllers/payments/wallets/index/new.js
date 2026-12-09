import Controller from '@ember/controller';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import { task } from 'ember-concurrency';

const DEFAULT_PROPERTIES = {
    status: 'active',
    type: 'customer',
    is_frozen: false,
};

export default class PaymentsWalletsIndexNewController extends Controller {
    @service store;
    @service currentUser;
    @service hostRouter;
    @service notifications;
    @service intl;
    @service events;

    @tracked overlay;
    @tracked wallet = this.store.createRecord('ledger-wallet', this.defaultProperties());

    /** New records start in the company currency (round 2), not USD. */
    defaultProperties() {
        return { ...DEFAULT_PROPERTIES, currency: this.currentUser.company?.currency ?? 'THB' };
    }

    get actionButtons() {
        return [];
    }

    @task *save(wallet) {
        try {
            yield wallet.save();
            this.events.trackResourceCreated(wallet);
            this.overlay?.close();

            yield this.hostRouter.refresh();
            yield this.hostRouter.transitionTo('console.ledger.payments.wallets.index.details', wallet);
            this.notifications.success(
                this.intl.t('common.resource-created-success-name', {
                    resource: 'Wallet',
                    resourceName: wallet.name,
                })
            );
            this.resetForm();
        } catch (err) {
            this.notifications.serverError(err);
        }
    }

    @action resetForm() {
        this.wallet = this.store.createRecord('ledger-wallet', this.defaultProperties());
    }
}
