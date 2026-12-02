import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { UsaFileInputModule } from '@gsa-sam/ngx-uswds';
import { SdsTableModule } from '@gsa-sam/sam-material-extensions';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyFieldFileInputComponent } from './file-input';

@Component({
  selector: 'formly-form-file-input',
  template:
    '<form [formGroup]="form" (ngSubmit)="onSubmit()"><formly-form [form]="form" [fields]="fields" [model]="model"></formly-form></form>',
  standalone: false,
})
class TestComponent {
  form = new UntypedFormGroup({});
  model = { files: [new File(['Example file'], 'example.txt', { type: 'text/plain' })] };
  onClick = vi.fn();
  fields: FormlyFieldConfig[] = [
    {
      key: 'files',
      type: 'fileinput',
      props: {
        multiple: true,
        tableDisplay: true,
        tableName: 'file-row-actions',
        tableColumns: [{ label: 'Name', columnName: 'name', property: 'name', onClick: this.onClick }],
      },
    },
  ];
  submitCount = 0;

  onSubmit() {
    this.submitCount++;
  }
}

describe('Formly Field fileinput Component', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, FormlyFieldFileInputComponent],
      imports: [
        CommonModule,
        ReactiveFormsModule,
        NoopAnimationsModule,
        UsaFileInputModule,
        SdsTableModule,
        FormlyModule.forRoot({ types: [{ name: 'fileinput', component: FormlyFieldFileInputComponent }] }),
      ],
    });
  });

  it('should not submit the parent form when a row action is clicked', () => {
    const fixture = TestBed.createComponent(TestComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('sds-table .usa-button--unstyled');

    button.click();

    expect(fixture.componentInstance.onClick).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.submitCount).toBe(0);
  });
});
