using Microsoft.AspNetCore.Rewrite;
using Steeltoe.io;
using Steeltoe.io.Components;
using Steeltoe.io.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpContextAccessor();
builder.Services.AddRazorComponents();

builder.Services.Configure<CalendarEventOptions>(builder.Configuration.GetSection("CalendarEvents"));

var app = builder.Build();

if (builder.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}
else
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
    app.UseHsts();
}

var rewriteOptions = new RewriteOptions()
    .AddRedirect("^docs/v3/obsolete", "docs/v4/welcome/migrate-quick-steps.html", 301)
    .AddRedirect("^circuit-breakers.*", "attic", 301)
    .AddRedirect("^steeltoe-circuitbreaker", "attic", 301)
    .AddRedirect("^event-driven", "attic", 301)
    .AddRedirect("^messaging.*", "attic", 301)
    .AddRedirect("^guides/messaging/rabbitmq.html", "attic", 301);

app.UseRewriter(rewriteOptions);

app.UseMiddleware<DocsRedirectMiddleware>(builder.Configuration);

app.UseHttpsRedirection();

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseRouting();

// UseStatusCodePagesWithReExecute must happen before anti-forgery to prevent errors
app.UseStatusCodePagesWithReExecute("/404");
app.UseAntiforgery();
app.MapRazorComponents<App>().Add(endpointBuilder =>
{
    // The version toggles probe the target page with a HEAD request before switching versions.
    // Razor component endpoints only accept GET and POST, so without this a HEAD request to a missing page
    // (re-executed as /404) or to a redirect page (such as /docs/v4/) returns 405 instead of 404 or a redirect.
    // Routing only reads the last IHttpMethodMetadata entry of an endpoint (the entries are not combined),
    // so add a copy of that entry that also accepts HEAD, instead of an entry with only HEAD.
    if (endpointBuilder.Metadata.OfType<IHttpMethodMetadata>().LastOrDefault() is { } methodMetadata &&
        methodMetadata.HttpMethods.Contains(HttpMethods.Get) && !methodMetadata.HttpMethods.Contains(HttpMethods.Head))
    {
        endpointBuilder.Metadata.Add(new HttpMethodMetadata([.. methodMetadata.HttpMethods, HttpMethods.Head], methodMetadata.AcceptCorsPreflight));
    }
});


app.Run();
