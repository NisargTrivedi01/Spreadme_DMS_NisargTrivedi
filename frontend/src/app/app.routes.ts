import { Routes } from '@angular/router';
import { Categories } from './pages/categories/categories.component';
import { Dashboard } from './pages/dashboard/dashboard.component';
import { DocumentDetail } from './pages/document-detail/document-detail.component';
import { DocumentList } from './pages/document-list/document-list.component';
import { DocumentUpload } from './pages/document-upload/document-upload.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: Dashboard, title: 'Dashboard - DMS' },
  { path: 'documents', component: DocumentList, title: 'Documents - DMS' },
  { path: 'upload', component: DocumentUpload, title: 'Upload Document - DMS' },
  { path: 'documents/:id', component: DocumentDetail, title: 'Document Details - DMS' },
  { path: 'categories', component: Categories, title: 'Categories - DMS' },
  { path: '**', redirectTo: 'dashboard' },
];
