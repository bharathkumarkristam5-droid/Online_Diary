import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { ToastService } from './core/ui/toast-service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the router outlet and notification region', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).toBeTruthy();
    expect(el.querySelector('[aria-live="polite"]')).toBeTruthy();
  });

  it('shows toasts', async () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(ToastService).success('Entry saved');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Entry saved');
  });
});
