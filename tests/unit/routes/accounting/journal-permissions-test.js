import { module, test } from 'qunit';
import Service from '@ember/service';
import { setupTest } from 'fleetbase-ledger-engine/tests/helpers';

// Part 10 (7 Dec): the journal routes checked 'journal-entry', a resource the Ledger schema never seeds, so only
// admins could open them. They must use the seeded resource name 'journal'.
class AbilitiesStub extends Service {
    asked = [];
    allowed = new Set();
    can(permission) {
        this.asked.push(permission);
        return this.allowed.has(permission);
    }
    cannot(permission) {
        return !this.can(permission);
    }
}

class HostRouterStub extends Service {
    transitions = [];
    transitionTo(name) {
        this.transitions.push(name);
    }
}

class NotificationsStub extends Service {
    warning() {}
}

module('Unit | Route | accounting/journal permissions', function (hooks) {
    setupTest(hooks);

    hooks.beforeEach(function () {
        this.owner.register('service:abilities', AbilitiesStub);
        this.owner.register('service:host-router', HostRouterStub);
        this.owner.register('service:hostRouter', HostRouterStub);
        this.owner.register('service:notifications', NotificationsStub);
    });

    test('new journal entry opens for a role with ledger create journal', function (assert) {
        const abilities = this.owner.lookup('service:abilities');
        abilities.allowed.add('ledger create journal');
        const route = this.owner.lookup('route:accounting/journal/index/new');

        route.beforeModel();

        assert.deepEqual(abilities.asked, ['ledger create journal']);
        assert.deepEqual(route.hostRouter.transitions, [], 'not sent away');
    });

    test('new journal entry sends a role without the permission back to the list', function (assert) {
        const route = this.owner.lookup('route:accounting/journal/index/new');

        route.beforeModel();

        assert.deepEqual(route.hostRouter.transitions, ['console.ledger.accounting.journal.index']);
    });
});
