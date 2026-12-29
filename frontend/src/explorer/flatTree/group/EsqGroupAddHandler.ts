/**
*  Esquire frameworks (tm)
*
*  Copyright(c) 2001, 2026 mir0n&co www.mir0n.pro
*  mailto:mir0n.the.programmer@gmail.com
*
* History :
* 12/28/2026 mir0n  v2.0.7 -- created: "Add" in the menu of a user group: picks a user and adds the shortcut to the
*                   group
*/
import { MatDialogRef } from '@angular/material/dialog';
import { Observable, firstValueFrom } from 'rxjs';
import {
    EsqExplorerCallApi,
    EsqEntityCommandContext,
    EsqEntityCommandHandler,
    EsqNodeCommandContext,
    EsqObjectKind,
    EsqObjectKindFactory,
    EsqTreeNode,
    EsqUtils,
} from '@mir0n-pro/esquire.ui/api';
import { EsqFlatTreeSelectorFactory } from '@mir0n-pro/esquire.ui/explorer/flatTree';
import { EsqShellConstants } from '../app-shell.contants';
import { EsqSelectUserDialog } from './EsqSelectUserDialog';

export interface EsqGroupCommandSubmitter {
    add(kind: number, id: string, userId: string): Observable<any>;
}

/**
 * "New" of a shortcut kind, "Add" in the menu of a user group: the group gets a shortcut to a user
 */
export class EsqGroupAddHandler implements EsqEntityCommandHandler {

    //xxx: the tree learns about the change from the bus, a moment after the answer
    private static readonly REFRESH_DELAY: number = 600;

    constructor(
        private submitter: EsqGroupCommandSubmitter,
        private selectorFactory: EsqFlatTreeSelectorFactory
    ) {}

    canHandle(cmd: string): boolean {
        return cmd === EsqExplorerCallApi.CMD_NEW;
    }

    async executeWithNode(context: EsqNodeCommandContext): Promise<void> {
        const group: EsqTreeNode = context.node;
        if (group.kind.inFamily(EsqShellConstants.FAMILY_GROUP)) {
            const picked: any = await this.pickUser(context, EsqObjectKindFactory.normalize(Number(context.subCmd)));
            if (picked) {
                await this.submit(context, group, picked.entityId);
            }
        }
    }

    //xxx: only the menu of a group starts it, and the menu has a node
    async executeWithEntity(context: EsqEntityCommandContext): Promise<void> {}

    private async pickUser(context: EsqNodeCommandContext, userKind: number): Promise<any> {
        let org: EsqTreeNode | undefined = context.node.parent;
        while (org && !org.kind.inFamily(EsqObjectKind.FAMILY_ORG)) {
            org = org.parent;
        }
        const dialogRef: MatDialogRef<EsqSelectUserDialog> = context.dialog.open(EsqSelectUserDialog, {
            autoFocus: false,
            panelClass: 'esq-dialog',
            data: {
                title:           context.node.kind.newAction + ' to ' + context.node.name,
                orgId:           org ? org.entityId : '',
                userKind:        userKind,
                userId:          context.userId,
                selectorFactory: this.selectorFactory,
                callApi:         context.callApi,
            }
        });
        dialogRef.updateSize('320px', '480px');
        return firstValueFrom(dialogRef.afterClosed());
    }

    private async submit(context: EsqNodeCommandContext, group: EsqTreeNode, userId: string): Promise<void> {
        try {
            await firstValueFrom(this.submitter.add(group.kind.id, group.entityId, userId));
            setTimeout(() => context.host?.onTreeRefresh(group.id, true), EsqGroupAddHandler.REFRESH_DELAY);
        } catch (err: any) {
            const action: string = group.kind.newAction;
            await context.callApi.confirmDlg(group.kind, group.name + ' ' + action + ' Error',
                action + ' failed: ' + EsqUtils.errorMessage(err), EsqExplorerCallApi.ConfirmFlag.Ok);
        }
    }
}
