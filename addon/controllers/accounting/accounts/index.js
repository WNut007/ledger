import Controller from '@ember/controller';
import { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

export default class AccountingAccountsIndexController extends Controller {
    @service accountActions;
    @service tableContext;
    @service intl;
    @service notifications;

    @tracked queryParams = this.accountActions.queryParamsFor(['page', 'limit', 'sort', 'query', 'type', 'status', 'currency']);
    @tracked page = 1;
    @tracked limit = 30;
    @tracked sort = 'code';
    @tracked query = null;
    @tracked type = null;
    @tracked status = null;
    @tracked currency = null;
    @tracked table = null;

    get actionButtons() {
        return [
            {
                id: 'refresh',
                icon: 'refresh',
                onClick: this.accountActions.refresh,
                helpText: this.intl.t('common.refresh'),
            },
            {
                id: 'create',
                permission: 'ledger create account',
                text: this.intl.t('common.new'),
                type: 'primary',
                icon: 'plus',
                onClick: this.accountActions.transition.create,
            },
        ];
    }

    get bulkActions() {
        const selected = this.tableContext.getSelectedRows();
        return [
            {
                id: 'bulk-delete',
                permission: 'ledger delete account',
                label: this.intl.t('common.delete-selected-count', { count: selected.length }),
                class: 'text-red-500',
                fn: this.bulkDelete,
            },
        ];
    }

    /** System accounts (cash, revenue, receivables ... that the ledger posts to) cannot be deleted; the server refuses them too. */
    @action bulkDelete() {
        const system = this.tableContext.getSelectedRows().filter((account) => account?.is_system_account);
        if (system.length) {
            const names = system.map((account) => account.code || account.name).join(', ');
            return this.notifications.warning(this.intl.t('ledger-ui.s.st.system-account-no-delete', { names }));
        }

        return this.accountActions.bulkDelete();
    }

    @action deleteAccount(account) {
        return this.accountActions.delete(account, {
            title: this.intl.t('common.delete-resource-named', { resource: this.intl.t('resource.account'), resourceName: account.name }) + '?',
        });
    }

    get columns() {
        return [
            {
                id: 'name',
                sticky: true,
                label: this.intl.t('column.name'),
                valuePath: 'name',
                cellComponent: 'table/cell/anchor',
                action: this.accountActions.transition.view,
                resizable: true,
                sortable: true,
                filterable: true,
                filterParam: 'name',
                filterComponent: 'filter/string',
            },
            {
                id: 'code',
                label: this.intl.t('column.code'),
                valuePath: 'code',
                cellComponent: 'table/cell/anchor',
                action: this.accountActions.transition.view,
                resizable: true,
                sortable: true,
                filterable: true,
                filterParam: 'code',
                filterComponent: 'filter/string',
            },
            {
                id: 'type',
                label: this.intl.t('column.type'),
                valuePath: 'type',
                humanize: true,
                resizable: true,
                sortable: true,
                filterable: true,
                filterParam: 'type',
                filterComponent: 'filter/select',
                filterOptionLabel: 'label',
                filterOptionValue: 'value',
                filterOptions: [
                    { label: this.intl.t('ledger-ui.s.asset'), value: 'asset' },
                    { label: this.intl.t('ledger-ui.s.liability'), value: 'liability' },
                    { label: this.intl.t('ledger-ui.s.equity'), value: 'equity' },
                    { label: this.intl.t('ledger-ui.s.revenue'), value: 'revenue' },
                    { label: this.intl.t('ledger-ui.s.expense'), value: 'expense' },
                ],
            },
            {
                id: 'currency',
                label: this.intl.t('column.currency'),
                valuePath: 'currency',
                resizable: true,
                sortable: true,
                filterable: true,
                filterParam: 'currency',
                filterComponent: 'filter/string',
            },
            {
                id: 'balance',
                label: this.intl.t('column.balance'),
                cellComponent: 'table/cell/currency',
                valuePath: 'balance',
                resizable: true,
                sortable: true,
            },
            {
                id: 'status',
                label: this.intl.t('column.status'),
                valuePath: 'status',
                cellComponent: 'table/cell/status',
                resizable: true,
                sortable: true,
                filterable: true,
                filterParam: 'status',
                filterComponent: 'filter/select',
                filterOptions: [
                    { label: this.intl.t('ledger-ui.s.active'), value: 'active' },
                    { label: this.intl.t('ledger-ui.s.inactive'), value: 'inactive' },
                ],
            },
            {
                label: '',
                cellComponent: 'table/cell/dropdown',
                ddButtonText: false,
                ddButtonIcon: 'ellipsis-h',
                ddButtonIconPrefix: 'fas',
                ddMenuLabel: this.intl.t('common.resource-actions', { resource: this.intl.t('resource.account') }),
                cellClassNames: 'overflow-visible',
                wrapperClass: 'flex items-center justify-end mx-2',
                sticky: 'right',
                width: 60,
                sortable: false,
                filterable: false,
                resizable: false,
                searchable: false,
                actions: [
                    {
                        id: 'view',
                        label: this.intl.t('common.view-resource', { resource: this.intl.t('resource.account') }),
                        icon: 'eye',
                        fn: this.accountActions.transition.view,
                        permission: 'ledger view account',
                    },
                    {
                        id: 'delete',
                        label: this.intl.t('common.delete-resource', { resource: this.intl.t('resource.account') }),
                        icon: 'trash',
                        fn: this.deleteAccount,
                        class: 'text-red-500 hover:text-red-700',
                        permission: 'ledger delete account',
                        isVisible: (account) => !account?.is_system_account,
                    },
                ],
            },
        ];
    }
}
