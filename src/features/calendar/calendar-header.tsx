export function CalendarHeader({
  count,
  personalCount,
  action,
}: {
  count: number;
  personalCount?: number;
  action?: React.ReactNode;
}) {
  return (
    <section className="calendar-header catalog-header relative isolate mb-6 grid min-h-[180px] grid-cols-[minmax(0,1fr)_154px] items-center gap-5 overflow-hidden rounded-[22px] border border-[#fffaf5] bg-[rgba(255,239,225,.78)] bg-[linear-gradient(112deg,rgba(255,255,255,.7),rgba(255,255,255,.08)_72%)] px-7 py-[22px] backdrop-blur-[14px] backdrop-saturate-[108%] shadow-[0_10px_28px_#5f412b13,inset_0_1px_0_#fff] [@media(760px<width<=1120px)]:grid-cols-[minmax(0,1fr)_134px] [@media(760px<width<=1120px)]:px-[22px] [@media(540px<width<=760px)]:grid-cols-[minmax(0,1fr)_120px] [@media(540px<width<=760px)]:gap-3 [@media(540px<width<=760px)]:p-5 [@media(width<=540px)]:mb-[22px] [@media(width<=540px)]:min-h-0 [@media(360px<width<=540px)]:grid-cols-[minmax(0,1fr)_82px] [@media(width<=540px)]:gap-[10px] [@media(360px<width<=540px)]:p-[18px] [@media(width<=360px)]:p-4 [@media(width<=360px)]:grid-cols-[minmax(0,1fr)_70px]">
      <img
        src="/assets/journey-hero-v14.webp"
        alt=""
        width="1800"
        height="600"
        className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-[85%_52%] opacity-[.48] mask-[linear-gradient(to_right,transparent_35%,black_86%)] [@media(width<=540px)]:object-[82%_50%] [@media(width<=540px)]:opacity-30 [@media(width<=540px)]:mask-[linear-gradient(to_bottom,black,transparent_88%)]"
      />
      <div className="[@media(width<=540px)]:contents">
        <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.25] font-bold tracking-[-.035em] [@media(width<=540px)]:col-start-1 [@media(width<=540px)]:row-start-1 [@media(width<=540px)]:self-end [@media(width<=360px)]:text-[22px]">
          {'Calendar'}
        </h1>
        <p className="mt-[7px] max-w-[650px] text-[16px] text-[#625247] [@media(width<=540px)]:col-start-1 [@media(width<=540px)]:row-start-2 [@media(width<=540px)]:mt-0 [@media(width<=540px)]:text-[15px]">
          {'Make room for deadlines, preparation, and dates that matter.'}
        </p>
        <div className="mt-4 flex min-h-11 flex-wrap items-center gap-x-[22px] gap-y-3 [@media(width<=540px)]:col-span-full [@media(width<=540px)]:mt-[5px] [@media(width<=540px)]:gap-3">
          <div className="flex flex-wrap items-baseline gap-x-[18px] gap-y-[6px] text-[14px] text-[#625247] [@media(width<=760px)]:text-[13px] [@media(width<=540px)]:gap-x-[14px] [@media(width<=540px)]:gap-y-[5px]">
            <span>
              <strong className="text-[16px] font-[750] text-[#4c392d]">{count}</strong>{' '}
              {'active or upcoming official schedules'}
            </span>
            {personalCount !== undefined && (
              <span>
                <strong className="text-[16px] font-[750] text-[#4c392d]">{personalCount}</strong>{' '}
                {personalCount === 1 ? 'personal date' : 'personal dates'}
              </span>
            )}
          </div>
          {action}
        </div>
      </div>
      <span
        aria-hidden="true"
        className="calendar-mascot motion-element grid min-w-0 origin-[50%_85%] place-items-center motion-safe:animate-calendar [@media(width<=540px)]:col-start-2 [@media(width<=540px)]:row-span-2 [@media(width<=540px)]:row-start-1"
      >
        <img
          src="/assets/majo-v12/calendar.webp"
          alt=""
          width="144"
          height="144"
          className="size-36 object-contain [@media(760px<width<=1120px)]:size-[130px] [@media(540px<width<=760px)]:size-[118px] [@media(360px<width<=540px)]:h-[94px] [@media(360px<width<=540px)]:w-[82px] [@media(width<=360px)]:h-[86px] [@media(width<=360px)]:w-[70px]"
        />
      </span>
    </section>
  );
}
