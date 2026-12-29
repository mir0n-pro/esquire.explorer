/**
*  Esquire frameworks (tm)
*
*  Copyright(c) 2001, 2026 mir0n&co www.mir0n.pro
*  mailto:mir0n.the.programmer@gmail.com
*
* History :
*/
import { of, throwError } from 'rxjs';
import { EsqExplorerCallApi } from '@mir0n-pro/esquire.ui/api';
import { EsqGroupAddHandler } from 'src/explorer/flatTree/group/EsqGroupAddHandler';

describe('EsqGroupAddHandler', () => {
    var submitter: any;
    var picked: any;
    var context: any;
    var handler: EsqGroupAddHandler;

    function node(id: string, kindId: number, family: string, parent?: any): any {
        return {
            id: id, entityId: id, name: 'N' + id, parent: parent,
            kind: { id: kindId, newAction: 'Add', inFamily: (name: string) => name === family },
        };
    }

    beforeEach(() => {
        jasmine.clock().install();
        picked = { entityId: '7' };
        submitter = { add: jasmine.createSpy('add').and.returnValue(of({})) };
        context = {
            node: node('20', 60, 'ugrp', node('2', 20, 'org')),
            subCmd: '35',
            userId: '5',
            host: { onTreeRefresh: jasmine.createSpy('onTreeRefresh') },
            dialog: { open: jasmine.createSpy('open').and.returnValue({ updateSize: () => {}, afterClosed: () => of(picked) }) },
            callApi: { confirmDlg: jasmine.createSpy('confirmDlg').and.resolveTo(1) },
        };
        handler = new EsqGroupAddHandler(submitter, {} as any);
    });

    afterEach(() => jasmine.clock().uninstall());

    it('takes "New" only', () => {
        expect(handler.canHandle(EsqExplorerCallApi.CMD_NEW)).toBeTrue();
        expect(handler.canHandle(EsqExplorerCallApi.CMD_DELETE)).toBeFalse();
    });

    it('offers the users of the asked kind under the organization of the group', async () => {
        await handler.executeWithNode(context);
        const data: any = context.dialog.open.calls.mostRecent().args[1].data;
        expect(data.userKind).toBe(34);
        expect(data.orgId).toBe('2');
        expect(data.title).toBe('Add to N20');
    });

    it('finds the organization behind a folder', async () => {
        context.node = node('20', 60, 'ugrp', node('3~9', 9, '', node('3', 20, 'org')));
        await handler.executeWithNode(context);
        expect(context.dialog.open.calls.mostRecent().args[1].data.orgId).toBe('3');
    });

    it('adds the picked user, then refreshes the group in the tree', async () => {
        await handler.executeWithNode(context);
        expect(submitter.add).toHaveBeenCalledOnceWith(60, '20', '7');
        expect(context.host.onTreeRefresh).not.toHaveBeenCalled();
        jasmine.clock().tick(1000);
        expect(context.host.onTreeRefresh).toHaveBeenCalledOnceWith('20', true);
    });

    it('sends nothing when the dialog is cancelled', async () => {
        picked = null;
        await handler.executeWithNode(context);
        expect(submitter.add).not.toHaveBeenCalled();
    });

    it('sends nothing for a node that is not a group', async () => {
        context.node = node('2', 20, 'org');
        await handler.executeWithNode(context);
        expect(context.dialog.open).not.toHaveBeenCalled();
        expect(submitter.add).not.toHaveBeenCalled();
    });

    it('shows the reason when the server refuses, and refreshes nothing', async () => {
        submitter.add.and.returnValue(throwError(() => 'the user is already in the group'));
        await handler.executeWithNode(context);
        expect(context.callApi.confirmDlg.calls.mostRecent().args[2]).toContain('the user is already in the group');
        jasmine.clock().tick(1000);
        expect(context.host.onTreeRefresh).not.toHaveBeenCalled();
    });
});
