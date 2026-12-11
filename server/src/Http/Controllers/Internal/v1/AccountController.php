<?php

namespace Fleetbase\Ledger\Http\Controllers\Internal\v1;

use Fleetbase\Http\Requests\Internal\BulkDeleteRequest;
use Fleetbase\Ledger\Http\Controllers\LedgerResourceController;
use Fleetbase\Ledger\Http\Resources\v1\Account as AccountResource;
use Fleetbase\Ledger\Models\Account;
use Fleetbase\Ledger\Services\LedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountController extends LedgerResourceController
{
    /**
     * The resource to query.
     *
     * @var string
     */
    public $resource = 'account';

    /**
     * Delete one account, unless it is a system account (cash, revenue, receivables ... that the ledger posts to).
     *
     * @return \Illuminate\Http\Response|JsonResponse
     */
    public function deleteRecord($id, Request $request)
    {
        $refused = $this->refuseSystemAccounts([$id]);
        if ($refused) {
            return $refused;
        }

        return parent::deleteRecord($id, $request);
    }

    /**
     * Delete several accounts. Nothing is deleted when any of them is a system account.
     *
     * @return \Illuminate\Http\Response|JsonResponse
     */
    public function bulkDelete(BulkDeleteRequest $request)
    {
        $refused = $this->refuseSystemAccounts((array) $request->input('ids', []));
        if ($refused) {
            return $refused;
        }

        return parent::bulkDelete($request);
    }

    /**
     * A 422 naming the caller's system accounts among the given ids (uuid or public id), or null when there are none.
     */
    protected function refuseSystemAccounts(array $ids): ?JsonResponse
    {
        $ids = array_values(array_filter($ids, fn ($id) => is_string($id) && $id !== ''));
        if (!$ids) {
            return null;
        }

        $system = Account::where('company_uuid', session('company'))
            ->where('is_system_account', true)
            ->where(fn ($q) => $q->whereIn('uuid', $ids)->orWhereIn('public_id', $ids))
            ->get(['code', 'name']);

        if ($system->isEmpty()) {
            return null;
        }

        $names = $system->map(fn ($account) => $account->code ?: $account->name)->implode(', ');

        return response()->json(['errors' => ['System accounts cannot be deleted: ' . $names]], 422);
    }

    /**
     * Recalculate and update the balance for an account.
     */
    public function recalculateBalance(string $id, Request $request): AccountResource
    {
        $account = Account::where('company_uuid', session('company'))
            ->where(fn ($q) => $q->where('uuid', $id)->orWhere('public_id', $id))
            ->firstOrFail();

        $account->updateBalance();

        return new AccountResource($account);
    }

    /**
     * Return the general ledger for a specific account.
     *
     * Returns journal entries for the account with a computed running balance,
     * plus a summary of total debits, credits, and net balance.
     */
    public function generalLedger(string $id, Request $request): JsonResponse
    {
        $account = Account::where('company_uuid', session('company'))
            ->where(fn ($q) => $q->where('uuid', $id)->orWhere('public_id', $id))
            ->firstOrFail();

        $journals = app(LedgerService::class)->getGeneralLedger(
            $account,
            $request->input('date_from'),
            $request->input('date_to')
        );

        $isDebitNormal  = in_array($account->type, ['asset', 'expense']);
        $runningBalance = 0;
        $totalDebits    = 0;
        $totalCredits   = 0;

        $entries = $journals->map(function ($journal) use ($account, $isDebitNormal, &$runningBalance, &$totalDebits, &$totalCredits) {
            $isDebit  = $journal->debit_account_uuid === $account->uuid;
            $isCredit = $journal->credit_account_uuid === $account->uuid;

            $debitAmount  = $isDebit ? (int) $journal->amount : 0;
            $creditAmount = $isCredit ? (int) $journal->amount : 0;

            $totalDebits += $debitAmount;
            $totalCredits += $creditAmount;

            // Running balance follows normal balance convention:
            //   Debit-normal (asset, expense):    balance increases on debit, decreases on credit
            //   Credit-normal (liability, equity, revenue): balance increases on credit, decreases on debit
            if ($isDebitNormal) {
                $runningBalance += $debitAmount - $creditAmount;
            } else {
                $runningBalance += $creditAmount - $debitAmount;
            }

            return [
                'id'              => $journal->public_id,
                'date'            => $journal->entry_date?->toDateString(),
                'number'          => $journal->number,
                'type'            => $journal->type,
                'description'     => $journal->description ?? $journal->memo,
                'reference'       => $journal->reference,
                'debit_amount'    => $debitAmount,
                'credit_amount'   => $creditAmount,
                'running_balance' => $runningBalance,
                'currency'        => $journal->currency ?? $account->currency,
                'is_system_entry' => (bool) $journal->is_system_entry,
            ];
        });

        return response()->json([
            'account' => new AccountResource($account),
            'entries' => $entries,
            'summary' => [
                'total_debits'  => $totalDebits,
                'total_credits' => $totalCredits,
                'net_balance'   => $isDebitNormal ? ($totalDebits - $totalCredits) : ($totalCredits - $totalDebits),
                'currency'      => $account->currency,
                'entry_count'   => $entries->count(),
            ],
        ]);
    }
}
