import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type View = 'Overview' | 'Projects' | 'My work' | 'Teams' | 'People' | 'Reports';
interface Project { name: string; code: string; status: 'On track' | 'At risk' | 'Planning'; progress: number; due: string; owner: string; ownerTone: string; members: string[]; accent: string; }

@Component({
  imports: [CommonModule, FormsModule],
  selector: 'app-root',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class App {
  readonly nav: View[] = ['Overview', 'Projects', 'My work', 'Teams', 'People', 'Reports'];
  activeView = signal<View>('Overview');
  search = signal('');
  showQuickAdd = signal(false);
  showNotifications = signal(false);
  selectedProject = signal<Project | null>(null);
  toast = signal('');
  readonly projects: Project[] = [
    { name: 'Atlas Platform', code: 'CPMS-042', status: 'On track', progress: 74, due: 'Nov 30', owner: 'Eleanor Pena', ownerTone: 'violet', members: ['EP', 'MJ', 'SK', '+4'], accent: 'violet' },
    { name: 'Meridian Mobile', code: 'CPMS-039', status: 'At risk', progress: 48, due: 'Dec 12', owner: 'Marcus Johnson', ownerTone: 'coral', members: ['MJ', 'LW', 'AH', '+3'], accent: 'coral' },
    { name: 'Northstar Rollout', code: 'CPMS-045', status: 'Planning', progress: 18, due: 'Jan 18', owner: 'Sophia Kim', ownerTone: 'teal', members: ['SK', 'PK', '+2'], accent: 'teal' },
  ];
  readonly filteredProjects = computed(() => {
    const term = this.search().toLowerCase().trim();
    return term ? this.projects.filter(p => `${p.name} ${p.code}`.toLowerCase().includes(term)) : this.projects;
  });
  selectView(view: View) { this.activeView.set(view); this.selectedProject.set(null); }
  openProject(project: Project) { this.selectedProject.set(project); }
  notify(message: string) { this.toast.set(message); window.setTimeout(() => this.toast.set(''), 2600); }
  createProject() { this.showQuickAdd.set(false); this.notify('Project draft created. Connect the API to save it.'); }
}
