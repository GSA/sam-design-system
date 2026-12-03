import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Component, DebugElement } from '@angular/core';
import { UntypedFormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { SdsTabsModule, SelectionMode } from '@gsa-sam/components';
import { SdsFormlyTypes } from '../models/formly-types';
import { SdsFormlyModule } from '../formly.module';
import { FormlyTabsWrapperComponent } from './tabs.wrapper';

let testComponentInputs;

@Component({
  selector: 'formly-form-input',
  template: '',
  standalone: false,
})
class TestComponent {
  fields = testComponentInputs.fields;
  form: UntypedFormGroup = testComponentInputs.form;
  model = testComponentInputs.model || {};
  options = testComponentInputs.options;
  onModelChange = vi.fn();
}

const createTestComponent = (html: string) =>
  createGenericTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;

export function createGenericTestComponent<T>(html: string, type: { new (...args: any[]): T }): ComponentFixture<T> {
  TestBed.overrideComponent(type, { set: { template: html } });
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  return fixture as ComponentFixture<T>;
}

const getTabsFieldConfig = (): FormlyFieldConfig[] => {
  return [
    {
      key: 'keyword',
      wrappers: ['tabs'],
      props: {
        label: 'Keyword Search',
        description: `For more information on how to use our keyword search, visit our <a href="#"> help guide </a>`,
        hideOptional: true,
        tabClass: 'sds-tabs--default',
      },
      fieldGroup: [
        // tab 1
        {
          props: {
            tabHeader: 'Simple Search',
          },
          fieldGroup: [
            {
              key: 'keywordRadio',
              type: 'radio',
              defaultValue: 'anyWords',
              id: 'keywordRadioTest',
              props: {
                options: [
                  {
                    label: 'Any Words',
                    value: 'anyWords',
                  },
                  {
                    label: 'All Words',
                    value: 'allWords',
                  },
                  {
                    label: 'Exact Match',
                    value: 'exactMatch',
                  },
                ],
              },
            },
            {
              key: 'keywordTags',
              type: 'autocomplete',
              props: {
                expand: false,
                configuration: {
                  id: 'keyword',
                  primaryKeyField: 'key',
                  primaryTextField: 'text',
                  labelText: 'Search Keyword',
                  selectionMode: SelectionMode.MULTIPLE,
                  autocompletePlaceHolderText: '',
                  isTagModeEnabled: true,
                },
              },
            },
          ],
        },
        //tab 2
        {
          props: {
            tabHeader: 'Search Editor',
            submitButtonId: 'booleanSearchSubmit',
          },
          fieldGroup: [
            {
              key: 'keywordTextarea',
              type: SdsFormlyTypes.TEXTAREA,
              className: 'display-block padding-left-2 padding-right-2',
              props: {
                placeholder: 'e.g. ((rental AND property) OR (lease and property) AND NOT ( "short term"))',
                required: true,
              },
            },
            {
              type: SdsFormlyTypes.BUTTON,
              id: 'booleanSearchSubmit',
              className: 'display-block margin-top-1 padding-left-2 padding-right-2',
              props: {
                text: 'Search',
                type: 'submit',
              },
            },
          ],
        },
      ],
    },
  ];
};

/**
 * UNIT TESTS START HERE
 */
describe('Tabs Formly Field Component', () => {
  let fixture: ComponentFixture<TestComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, FormlyTabsWrapperComponent],
      imports: [NoopAnimationsModule, FormsModule, ReactiveFormsModule, SdsTabsModule, SdsFormlyModule, FormlyModule],
    });

    testComponentInputs = {
      form: new UntypedFormGroup({}),
      options: {},
      model: {},
      fields: getTabsFieldConfig(),
    };

    fixture = createTestComponent(
      '<formly-form [form]="form" [fields]="fields" [model]="model" [options]="options" (modelChange)="onModelChange($event)"></formly-form>',
    );
  });

  it('should properly trigger filter change on model update', async () => {
    const onModelChange = fixture.componentInstance.onModelChange;
    const secondRadioOption: HTMLInputElement = fixture.debugElement.query(By.css('#keywordRadioTest_1')).nativeElement;
    secondRadioOption.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(onModelChange).toHaveBeenCalled();
    expect(onModelChange.mock.lastCall[0].keyword.keywordRadio).toBe('allWords');
  });

  it('Should switch tabs on tab click', () => {
    const tabsElements: DebugElement[] = fixture.debugElement.queryAll(By.css('.sds-tabs__item'));
    expect(tabsElements.length).toEqual(2);
    expect(tabsElements[0].attributes['aria-selected']).toEqual('true');
    const secondTabButton: HTMLButtonElement = tabsElements[1].nativeElement;
    secondTabButton.click();
    fixture.detectChanges();
    expect(tabsElements[0].attributes['aria-selected']).toEqual('false');
    expect(tabsElements[1].attributes['aria-selected']).toEqual('true');
  });

  it('should render tab headers and commit the editor value only when Search is clicked', async () => {
    const tabsElements = fixture.debugElement.queryAll(By.css('.sds-tabs__item'));
    expect(tabsElements.map((tab) => tab.nativeElement.textContent.trim())).toEqual(['Simple Search', 'Search Editor']);
    tabsElements[1].nativeElement.click();
    fixture.detectChanges();

    const textarea: HTMLTextAreaElement = fixture.debugElement.query(By.css('textarea')).nativeElement;
    textarea.value = 'rental AND property';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.model.keyword.keywordTextarea).toBeUndefined();

    const searchButton: HTMLButtonElement = fixture.debugElement.query(
      By.css('button[aria-label="Search"]'),
    ).nativeElement;
    expect(searchButton.textContent.trim()).toBe('Search');
    searchButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.model.keyword.keywordTextarea).toBe('rental AND property');
    expect(fixture.componentInstance.onModelChange).toHaveBeenCalled();
    expect(fixture.componentInstance.onModelChange.mock.lastCall[0].keyword.keywordTextarea).toBe(
      'rental AND property',
    );

    textarea.value = '';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.model.keyword.keywordTextarea).toBe('rental AND property');
    searchButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.model.keyword.keywordTextarea).toBe('');
  });
});
