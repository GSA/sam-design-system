import { FormlyModule, FormlyForm, FormlyFormBuilder } from '@ngx-formly/core';
import { UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormlyFieldButtonComponent } from './button';
import { Component, ViewChild } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormlySelectModule } from '@ngx-formly/core/select';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

const createTestComponent = (html: string) =>
  createGenericTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;

export function createGenericTestComponent<T>(html: string, type: { new (...args: any[]): T }): ComponentFixture<T> {
  TestBed.overrideComponent(type, { set: { template: html } });
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  return fixture as ComponentFixture<T>;
}

let testComponentButtons;
let formBuilder: FormlyFormBuilder;
describe('Formly Field button Component', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, FormlyFieldButtonComponent],
      imports: [
        NoopAnimationsModule,
        ReactiveFormsModule,
        FormlySelectModule,
        FormlyModule.forRoot({
          types: [
            {
              name: 'button',
              component: FormlyFieldButtonComponent,
            },
          ],
        }),
      ],
    });
  });

  describe('button', () => {
    beforeEach(() => {
      testComponentButtons = {
        form: new UntypedFormGroup({}),
        options: {},
        model: {},
      };
    });
    it('should test click', () => {
      testComponentButtons.fields = [
        {
          key: 'button-test',
          type: 'button',
          props: {
            text: 'Show Extension',
            btnType: 'info',
            onClick: ($event) => {
              testComponentButtons.model.showExtension = 'show';
            },
          },
        },
      ];
      const fixture = createTestComponent(
          '<formly-form [form]="form" [fields]="fields" [model]="model"></formly-form>',
        ),
        trigger = fixture.nativeElement.querySelector('ng-star-inserted');
      const buttonField: any = fixture.debugElement.query(By.css('.usa-button'));

      const spy = vi.spyOn(buttonField?.nativeElement, 'click');
      buttonField.nativeElement.click();
      fixture.detectChanges();
      expect(spy).toHaveBeenCalled();
    });

    it('should test click worked', () => {
      testComponentButtons.fields = [
        {
          key: 'button-test',
          type: 'button',
          props: {
            text: 'Show Extension',
            btnType: 'info',
            onClick: ($event) => {
              testComponentButtons.model.showExtension = 'show';
            },
          },
        },
      ];
      const fixture = createTestComponent(
          '<formly-form [form]="form" [fields]="fields" [model]="model"></formly-form>',
        ),
        trigger = fixture.nativeElement.querySelector('ng-star-inserted');
      const buttonField: any = fixture.debugElement.query(By.css('.usa-button'));

      const spy = vi.spyOn(buttonField?.nativeElement, 'click');
      buttonField.nativeElement.click();
      buttonField.nativeElement.dispatchEvent(new Event('onClick'));
    });

    it('should not submit the parent form when clicked', () => {
      testComponentButtons.fields = [
        {
          key: 'showExtension',
          type: 'button',
          props: { text: 'Show Extension' },
        },
      ];
      const fixture = createTestComponent(
        '<form [formGroup]="form" (ngSubmit)="onSubmit()"><formly-form [form]="form" [fields]="fields" [model]="model"></formly-form></form>',
      );
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.usa-button');

      button.click();

      expect(fixture.componentInstance.submitCount).toBe(0);
    });

    it('should still call props.onClick when clicked inside a form', () => {
      const onClick = vi.fn();
      testComponentButtons.fields = [
        {
          key: 'showExtension',
          type: 'button',
          props: { text: 'Show Extension', onClick },
        },
      ];
      const fixture = createTestComponent(
        '<form [formGroup]="form" (ngSubmit)="onSubmit()"><formly-form [form]="form" [fields]="fields" [model]="model"></formly-form></form>',
      );
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.usa-button');

      button.click();

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent);
    });
  });
});

@Component({
  selector: 'formly-form-button',
  template: '',
  standalone: false,
})
class TestComponent {
  @ViewChild(FormlyForm, { static: false }) formlyForm: FormlyForm;

  fields = testComponentButtons.fields;
  form: UntypedFormGroup = testComponentButtons.form;
  model = testComponentButtons.model || {};
  options = testComponentButtons.options;
  submitCount = 0;

  onSubmit() {
    this.submitCount++;
  }
}
