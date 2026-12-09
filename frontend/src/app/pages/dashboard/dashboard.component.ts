import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardSummary, extractApiErrorMessage } from '../../models/dms.models';
import { DashboardService } from '../../services/dashboard.service';
import { FileSizePipe } from '../../shared/file-size.pipe';

@Component({
  imports: [RouterLink, DatePipe, FileSizePipe],
  selector: 'app-dashboard',
  styleUrl: './dashboard.component.css',
  templateUrl: './dashboard.component.html',
})
export class Dashboard implements OnInit {
  private readonly dashboardService = inject(DashboardService);

  readonly summary = signal<DashboardSummary | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.loading.set(true);
    this.error.set(null);

    this.dashboardService.getSummary().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(extractApiErrorMessage(err, 'Failed to load dashboard summary.'));
        this.loading.set(false);
      },
    });
  }
}
