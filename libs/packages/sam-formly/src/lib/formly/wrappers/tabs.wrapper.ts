import { Component, OnDestroy, OnInit } from '@angular/core';
import { FieldWrapper, FormlyFieldConfig } from '@ngx-formly/core';
import { Subscription } from 'rxjs';

@Component({
  template: `
    <label [attr.for]="id" class="usa-label text-bold text-base-dark">{{ props.label }}</label>
    <p [innerHTML]="props.description"></p>
    <div class="sds-filter-keywords">
      <ng-container *ngIf="field.fieldGroup?.length > 1; else singleField">
        <sds-tabs
          [tabClass]="props.tabClass ? props.tabClass : 'sds-tabs--formly'"
          [interceptTabChange]="props.interceptTabChange"
          (preTabChange)="props.preTabChange ? props.preTabChange($event) : null"
          [(selectedTab)]="props.selectedTab"
        >
          <sds-tab-panel *ngFor="let fieldConfig of field.fieldGroup" [tabHeader]="fieldConfig.props?.tabHeader">
            <formly-field [field]="fieldConfig"></formly-field>
          </sds-tab-panel>
        </sds-tabs>
      </ng-container>

      <ng-template #singleField>
        <div class="padding-left-2 padding-right-2 padding-bottom-1">
          <formly-field *ngFor="let fieldConfig of field.fieldGroup" [field]="fieldConfig"></formly-field>
        </div>
      </ng-template>
    </div>
  `,
  standalone: false,
})
export class FormlyTabsWrapperComponent extends FieldWrapper implements OnInit, OnDestroy {
  _initialModel: any;

  toDestroy: Subscription = new Subscription();

  ngOnInit() {
    // this._initialModel = this.model && this.model[this.key as string] ? { ...this.model[this.key as string] } : {};
    if (this.field && this.field.fieldGroup) {
      this.field.fieldGroup.forEach((fieldConfig: FormlyFieldConfig) => {
        this.updateFieldConfig(fieldConfig);
      });
    }

    const valueChangeSub = this.formControl.valueChanges.subscribe((newValue) => {
      this._initialModel = newValue;
    });
    this.toDestroy.add(valueChangeSub);
  }

  ngOnDestroy() {
    this.toDestroy.unsubscribe();
  }

  /**
   * Updates field configurations for each tab content when a submit button is present.
   * If a submit button id is not defined in the input field's template options, then simply exits
   * If submit button id is defined, then we expect a button of type submit to exist
   * in the field config's field group, and attach submit handling logic to
   * the button's click event.
   * @param fieldConfig - the FormlyFieldConfig to transform into an array
   */
  updateFieldConfig(fieldConfig: FormlyFieldConfig) {
    const submitButtonId = fieldConfig.props?.submitButtonId;
    if (!submitButtonId) {
      return;
    }

    // If submit button is present, manually add logic to update the form when the button is clicked
    fieldConfig.fieldGroup.forEach((field) => {
      if (field.id === submitButtonId) {
        field.props = field.props ? field.props : {};
        field.props.onClick = () => {
          this.updateFieldModel(fieldConfig);
        };
      }
      field.modelOptions = { ...field.modelOptions, updateOn: 'submit' };
      // Formly has already created these controls before the wrapper initializes.
      // Keep the existing control (and its subscriptions), but defer input updates until Search.
      if (field.formControl) {
        (field.formControl as typeof field.formControl & { _updateOn: string })._updateOn = 'submit';
      }
    });
  }

  /**
   * Submit handling logic for a field config that contains a submit button.
   * Angular form keeps a pendingValue internally to keep track of values
   * that exist in the input field, but have not yet been updated as the model
   * to to restrictions on when to update (such as onBlur or Submit). Thus we manually
   * do the update by setting the form's value to its pending value, which will
   * trigger a model change event for clients to execute on
   * @param fieldConfig - The field config whose form control need to be updated
   */
  updateFieldModel(fieldConfig: FormlyFieldConfig) {
    // Commit every pending control in this tab, including those inside keyed nested groups.
    const commit = (fields: FormlyFieldConfig[] = []) => {
      fields.forEach((child) => {
        const control: any = child.formControl;
        if (control && !child.fieldGroup && control._pendingChange) {
          if (control._pendingDirty) {
            control.markAsDirty();
          }
          control.setValue(control._pendingValue);
          control.markAsTouched();
        }
        commit(child.fieldGroup);
      });
    };
    commit(fieldConfig.fieldGroup);
  }

  // onModelChange(fieldConfig: FormlyFieldConfig) {
  //  this.form.get(this.key as string).setValue(fieldConfig.form.value);
  // }
}
