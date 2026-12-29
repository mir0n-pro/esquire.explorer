/**
*  Esquire frameworks (tm)
*
*  Copyright(c) 2001, 2026 mir0n&co www.mir0n.pro
*  mailto:mir0n.the.programmer@gmail.com
*
* History :
* 12/28/2026 mir0n  v2.0.7 -- created: the dialog that picks a user of one kind under the organization of the group
*/
import {
    Component,
    Inject,
    ViewEncapsulation,
} from '@angular/core';
import {
    MAT_DIALOG_DATA,
    MatDialogModule,
    MatDialogRef,
} from '@angular/material/dialog';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import {
    MatTree,
    MatTreeNode,
    MatTreeNodeDef,
    MatTreeNodePadding,
} from '@angular/material/tree';
import { MatIconModule } from '@angular/material/icon';
import { EsqObjectKind, EsqObjectKindFactory, EsqTreeNode } from '@mir0n-pro/esquire.ui/api';
import { EsqDialogResizeDirective } from '@mir0n-pro/esquire.ui/components';
import { EsqSelectEntityDialog, EsqFlatTreeSelectorFactory } from '@mir0n-pro/esquire.ui/explorer/flatTree';
import { EsqShellConstants } from '../app-shell.contants';

/**
 * Picks a user of one kind under one organization: orgId. The tree opens at that organization.
 */
@Component({
    selector: 'esq-select-user-dialog',
    standalone: true,
    imports: [
        CommonModule,
        MatToolbarModule,
        MatButtonModule,
        MatDialogModule,
        DragDropModule,
        MatTree,
        MatTreeNode,
        MatTreeNodeDef,
        MatTreeNodePadding,
        MatIconModule,
        EsqDialogResizeDirective,
    ],
    templateUrl: '../acct/EsqSelectEntityDialog.html',
    styleUrls: ['./EsqSelectUserDialog.scss'],
    encapsulation: ViewEncapsulation.None,
})
export class EsqSelectUserDialog extends EsqSelectEntityDialog {

    private orgId: string;
    private userKind: number;

    constructor(
        dialogRef: MatDialogRef<EsqSelectEntityDialog>,
        @Inject(MAT_DIALOG_DATA) data: any
    ) {
        const userKind: number = data.userKind;
        const kinds: Set<number> = new Set([EsqShellConstants.KIND_SYSTEM, EsqShellConstants.KIND_ORG, userKind]);
        //xxx: the folders are the kinds between the system and the organization
        for (let id: number = EsqShellConstants.KIND_SYSTEM + 1; id < EsqShellConstants.KIND_ORG; id++) {
            if (EsqObjectKindFactory.instanceOf(id).childKinds.includes(userKind)) {
                kinds.add(id);
            }
        }
        const factory: EsqFlatTreeSelectorFactory = data.selectorFactory;
        data.treeDs     = factory.createFlatTreeSelector(kinds, node => node.kind.id === userKind);
        data.resizeKey  = 'select-user:' + (data.userId || '');
        data.headerIcon = EsqObjectKindFactory.instanceOf(userKind).icon;
        data.entityId   = data.orgId;
        super(dialogRef, data);
        this.orgId    = String(data.orgId);
        this.userKind = userKind;
    }

    protected override isSelectable(node: EsqTreeNode): boolean {
        let ret: boolean = false;
        if (node.kind.id === this.userKind) {
            let holder: EsqTreeNode | undefined = node.parent;
            while (!ret && holder) {
                ret = holder.kind.inFamily(EsqObjectKind.FAMILY_ORG) && String(holder.entityId) === this.orgId;
                holder = holder.parent;
            }
        }
        return ret;
    }
}
