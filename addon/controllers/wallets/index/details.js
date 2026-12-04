import Controller from '@ember/controller';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';

export default class WalletsIndexDetailsController extends Controller {
    @service intl;
    @service notifications;
    @service modalsManager;
    @service fetch;
    @service hostRouter;

    get tabs() {
        return [
            { label: this.intl.t('ledger-ui.s.details'), route: 'console.ledger.wallets.index.details.index' },
            { label: this.intl.t('ledger-ui.s.transactions'), route: 'console.ledger.wallets.index.details.transactions' },
        ];
    }

    get actionButtons() {
        const wallet = this.model;
        const buttons = [
            { label: this.intl.t('ledger-ui.s.deposit'), icon: 'arrow-down', type: 'primary', onClick: this.depositFunds },
            { label: this.intl.t('ledger-ui.s.withdraw'), icon: 'arrow-up', type: 'default', onClick: this.withdrawFunds },
        ];
        if (wallet?.is_frozen) {
            buttons.push({ label: this.intl.t('ledger-ui.s.unfreeze'), icon: 'unlock', type: 'primary', onClick: this.unfreezeWallet });
        } else {
            buttons.push({ id: 'freeze', label: this.intl.t('ledger-ui.s.freeze-wallet'), icon: 'lock', type: 'danger', onClick: this.freezeWallet });
        }
        return buttons;
    }

    @action async depositFunds() {
        this.modalsManager.show('modals/wallet-deposit', { wallet: this.model });
    }

    @action async withdrawFunds() {
        this.modalsManager.show('modals/wallet-withdraw', { wallet: this.model });
    }

    /** Locking is never one click (part 9a.5): confirm first, naming the wallet. */
    @action async freezeWallet() {
        const wallet = this.model;

        this.modalsManager.confirm({
            title: this.intl.t('ledger-ui.s.freeze-wallet-title', { name: wallet.name }),
            body: this.intl.t('ledger-ui.s.freeze-wallet-body'),
            acceptButtonText: this.intl.t('ledger-ui.s.freeze-wallet'),
            acceptButtonIcon: 'lock',
            acceptButtonScheme: 'danger',
            confirm: async (modal) => {
                modal.startLoading();
                try {
                    await this.fetch.post(`wallets/${wallet.id}/freeze`, {}, { namespace: 'ledger/int/v1' });
                    this.notifications.success(this.intl.t('ledger-ui.s.wallet-frozen'));
                    modal.done();
                    this.hostRouter.refresh();
                } catch (error) {
                    this.notifications.serverError(error);
                    modal.stopLoading();
                }
            },
        });
    }

    @action async unfreezeWallet() {
        try {
            await this.fetch.post(`wallets/${this.model.id}/unfreeze`, {}, { namespace: 'ledger/int/v1' });
            this.notifications.success(this.intl.t('ledger-ui.s.wallet-unfrozen'));
            this.hostRouter.refresh();
        } catch (error) {
            this.notifications.serverError(error);
        }
    }
}
