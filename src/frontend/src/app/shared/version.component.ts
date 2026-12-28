import { Component, Input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { VERSION_APP } from '../version.genere';

/** Version de l'application (package, commit, date de compilation), discrète, en bas des écrans. */
@Component({
  selector: 'app-version',
  standalone: true,
  imports: [DatePipe],
  template: `
    <span class="version-app" [class.centre]="centre"
      [title]="'Version ' + v.version + (v.commit ? ' · commit ' + v.commit : '') + (v.branche ? ' · ' + v.branche : '') + ' · compilée le ' + (v.date | date: 'dd/MM/yyyy HH:mm')">
      Version {{ v.version }}@if (v.commit) { · {{ v.commit }} } · {{ v.date | date: 'dd/MM/yyyy' }}
    </span>
  `,
  styles: [`
    .version-app { display: block; font-size: .72rem; color: var(--p-text-muted-color); opacity: .85; line-height: 1.4; }
    .centre { text-align: center; }
  `],
})
export class VersionComponent {
  @Input() centre = false;
  readonly v = VERSION_APP;
}
