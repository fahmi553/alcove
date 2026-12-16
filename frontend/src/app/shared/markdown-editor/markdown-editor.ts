import {
  afterNextRender, Component, DestroyRef, effect, ElementRef, forwardRef, inject, input, output, viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Editor } from '@tiptap/core';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

// Edit formatted content while the Angular form stores Markdown.
@Component({
  selector: 'app-markdown-editor',
  template: '<div #editorHost></div>',
  styleUrl: './markdown-editor.css',
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MarkdownEditor), multi: true }],
})
export class MarkdownEditor implements ControlValueAccessor {
  readonly readOnly = input(false);
  readonly selectionChanged = output<string>();

  private readonly editorHost = viewChild.required<ElementRef<HTMLElement>>('editorHost');
  private editor?: Editor;
  private markdown = '';
  private disabled = false;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    afterNextRender(() => this.mountEditor());
    effect(() => {
      const readOnly = this.readOnly();
      this.editor?.setEditable(!readOnly && !this.disabled, false);
    });
    inject(DestroyRef).onDestroy(() => this.editor?.destroy());
  }

  // Reset the editor's undo history when the form loads different content.
  writeValue(value: string | null): void {
    const markdown = value ?? '';
    if (markdown && markdown === this.markdown) return;

    this.markdown = markdown;
    if (this.editor) this.mountEditor();
  }

  registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.editor?.setEditable(!disabled && !this.readOnly(), false);
  }

  private mountEditor(): void {
    this.editor?.destroy();
    this.editor = new Editor({
      element: this.editorHost().nativeElement,
      extensions: [
        StarterKit.configure({ link: { openOnClick: false }, trailingNode: false }),
        Markdown.configure({ markedOptions: { breaks: true } }),
      ],
      content: this.markdown,
      contentType: 'markdown',
      editable: !this.disabled && !this.readOnly(),
      editorProps: {
        attributes: {
          class: 'alcove-markdown',
          role: 'textbox',
          'aria-label': 'Note body',
          'aria-multiline': 'true',
          'aria-placeholder': 'Write your note',
        },
      },
      onUpdate: ({ editor }) => {
        this.markdown = editor.getMarkdown();
        this.onChange(this.markdown);
      },
      onSelectionUpdate: ({ editor }) => {
        const { from, to } = editor.state.selection;
        this.selectionChanged.emit(editor.state.doc.textBetween(from, to, ' ', ' '));
      },
      onBlur: () => this.onTouched(),
    });
  }
}
