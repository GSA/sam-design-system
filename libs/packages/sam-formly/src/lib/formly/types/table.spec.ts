import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormControl } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { SdsTableModule } from '@gsa-sam/sam-material-extensions';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyFieldTableComponent } from './table';

@Component({
  selector: 'formly-form-table',
  template:
    '<form [formGroup]="form" (ngSubmit)="onSubmit()"><formly-form [form]="form" [fields]="fields" [model]="model"></formly-form></form>',
  standalone: false,
})
class TestComponent {
  model = [{ name: 'Example row' }];
  form = new UntypedFormArray(this.model.map((row) => new UntypedFormControl(row)));
  onClick = vi.fn();
  fields: FormlyFieldConfig[] = [
    {
      type: 'table',
      props: {
        name: 'row-actions',
        tableColumns: [{ label: 'Name', columnName: 'name', property: 'name', onClick: this.onClick }],
      },
    },
  ];
  submitCount = 0;

  onSubmit() {
    this.submitCount++;
  }
}

describe('Formly Field table Component', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, FormlyFieldTableComponent],
      imports: [
        CommonModule,
        ReactiveFormsModule,
        NoopAnimationsModule,
        SdsTableModule,
        FormlyModule.forRoot({ types: [{ name: 'table', component: FormlyFieldTableComponent }] }),
      ],
    });
  });

  it('should not submit the parent form when a row action is clicked', () => {
    const fixture = TestBed.createComponent(TestComponent);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('sds-table .usa-button--unstyled');

    button.click();

    expect(fixture.componentInstance.onClick).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.submitCount).toBe(0);
  });
});
